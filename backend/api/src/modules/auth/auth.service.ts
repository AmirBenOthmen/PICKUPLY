import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from '@pickuply/validation';
import { randomUUID } from 'node:crypto';
import { AuditService } from '../../common/audit/audit.service.js';
import type { AccessTokenPayload } from '../../common/auth/auth-user.js';
import { AppError } from '../../common/http/app-error.js';
import { ENV } from '../../config/config.module.js';
import { isDemoAccount } from '../../config/demo-guard.js';
import type { Env } from '../../config/env.js';
import type { User } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { MailService } from '../mail/mail.service.js';
import { DUMMY_HASH_PROMISE, hashPassword, needsRehash, verifyPassword } from './password.js';
import { randomToken, sha256 } from './tokens.js';

export interface ClientInfo {
  ip?: string | undefined;
  userAgent?: string | undefined;
}

export interface AuthTokens {
  accessToken: string;
  accessTokenExpiresIn: number;
  refreshToken: string;
  refreshTokenExpiresAt: string;
}

const strip = ({
  refreshTokenId: _id,
  ...tokens
}: AuthTokens & { refreshTokenId: string }): AuthTokens => tokens;

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

const invalidCredentials = () =>
  new AppError('INVALID_CREDENTIALS', 'Email or password is incorrect', HttpStatus.UNAUTHORIZED);
const invalidRefresh = () =>
  new AppError(
    'INVALID_REFRESH_TOKEN',
    'Session expired, please sign in again',
    HttpStatus.UNAUTHORIZED,
  );

export const publicUser = (u: User) => ({
  id: u.id,
  email: u.email,
  firstName: u.firstName,
  lastName: u.lastName,
  phone: u.phone,
  locale: u.locale,
  platformRole: u.platformRole,
  createdAt: u.createdAt,
});

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    private readonly mail: MailService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async register(input: RegisterInput, client: ClientInfo) {
    const existing = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      throw new AppError(
        'EMAIL_TAKEN',
        'An account already exists for this email',
        HttpStatus.CONFLICT,
      );
    }
    const user = await this.prisma.user.create({
      data: {
        email: input.email,
        passwordHash: await hashPassword(input.password),
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone ?? null,
        locale: input.locale,
        customerProfile: { create: {} },
        loyaltyAccount: { create: {} },
      },
    });
    await this.audit.record({
      actorId: user.id,
      action: 'auth.register',
      entityType: 'User',
      entityId: user.id,
      ip: client.ip ?? null,
    });
    return {
      user: publicUser(user),
      tokens: strip(await this.issueTokens(user, randomUUID(), client)),
    };
  }

  async login(input: LoginInput, client: ClientInfo) {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    // Always run one scrypt comparison so response time does not reveal whether the email exists.
    const valid = await verifyPassword(
      input.password,
      user?.passwordHash ?? (await DUMMY_HASH_PROMISE),
    );
    if (!user || !valid || user.deletedAt) throw invalidCredentials();
    // Demo accounts share a public password: they can never sign in to a production API,
    // except on an explicitly flagged public demo instance (D-071).
    if (
      this.env.NODE_ENV === 'production' &&
      !this.env.ALLOW_DEMO_ACCOUNTS &&
      isDemoAccount(user.email)
    )
      throw invalidCredentials();
    if (user.status !== 'ACTIVE') {
      throw new AppError('ACCOUNT_SUSPENDED', 'This account is suspended', HttpStatus.FORBIDDEN);
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        lastLoginAt: new Date(),
        ...(needsRehash(user.passwordHash)
          ? { passwordHash: await hashPassword(input.password) }
          : {}),
      },
    });
    await this.audit.record({
      actorId: user.id,
      action: 'auth.login',
      entityType: 'User',
      entityId: user.id,
      ip: client.ip ?? null,
    });
    return {
      user: publicUser(user),
      tokens: strip(await this.issueTokens(user, randomUUID(), client)),
    };
  }

  /**
   * Rotates a refresh token. A token can be used exactly once; reusing a rotated token revokes
   * the whole family (all sessions descending from the same login).
   */
  async refresh(refreshToken: string, client: ClientInfo): Promise<AuthTokens> {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
      include: { user: true },
    });
    if (!stored) throw invalidRefresh();

    if (stored.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { familyId: stored.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.audit.record({
        actorId: stored.userId,
        action: 'auth.refresh_reuse_detected',
        entityType: 'User',
        entityId: stored.userId,
        ip: client.ip ?? null,
      });
      throw invalidRefresh();
    }
    if (
      stored.expiresAt <= new Date() ||
      stored.user.status !== 'ACTIVE' ||
      stored.user.deletedAt
    ) {
      throw invalidRefresh();
    }

    // Conditional update: only one concurrent refresh with the same token can win.
    const claimed = await this.prisma.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (claimed.count === 0) throw invalidRefresh();

    const tokens = await this.issueTokens(stored.user, stored.familyId, client);
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { replacedById: tokens.refreshTokenId },
    });
    return strip(tokens);
  }

  async logout(refreshToken: string): Promise<void> {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(refreshToken) },
    });
    if (!stored) return;
    await this.prisma.refreshToken.updateMany({
      where: { familyId: stored.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Always succeeds from the client's point of view (no account enumeration). */
  async forgotPassword(input: ForgotPasswordInput, client: ClientInfo): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (!user || user.deletedAt || user.status !== 'ACTIVE') return;
    const token = await this.createResetToken(user.id);
    await this.mail.send({
      to: user.email,
      subject: 'PICKUPLY — reset your password',
      text: `Use this code in the PICKUPLY app to choose a new password (valid 1 hour):\n\n${token}\n\nIf you did not ask for this, ignore this email.`,
    });
    await this.audit.record({
      actorId: user.id,
      action: 'auth.password_reset_requested',
      entityType: 'User',
      entityId: user.id,
      ip: client.ip ?? null,
    });
  }

  async createResetToken(userId: string, ttlMs = RESET_TOKEN_TTL_MS): Promise<string> {
    const token = randomToken();
    await this.prisma.passwordResetToken.create({
      data: { userId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ttlMs) },
    });
    return token;
  }

  async resetPassword(input: ResetPasswordInput, client: ClientInfo): Promise<void> {
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: sha256(input.token) },
    });
    if (!record || record.usedAt || record.expiresAt <= new Date()) {
      throw new AppError('INVALID_RESET_TOKEN', 'This reset code is invalid or expired');
    }
    const passwordHash = await hashPassword(input.password);
    await this.prisma.$transaction([
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      // Sign out everywhere after a password reset.
      this.prisma.refreshToken.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    await this.audit.record({
      actorId: record.userId,
      action: 'auth.password_reset',
      entityType: 'User',
      entityId: record.userId,
      ip: client.ip ?? null,
    });
  }

  async changePassword(
    userId: string,
    input: ChangePasswordInput,
    client: ClientInfo,
  ): Promise<void> {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await verifyPassword(input.currentPassword, user.passwordHash)))
      throw invalidCredentials();
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await hashPassword(input.newPassword) },
    });
    await this.audit.record({
      actorId: userId,
      action: 'auth.password_changed',
      entityType: 'User',
      entityId: userId,
      ip: client.ip ?? null,
    });
  }

  private async issueTokens(user: User, familyId: string, client: ClientInfo) {
    const payload: AccessTokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.platformRole,
    };
    const accessToken = await this.jwt.signAsync(payload);
    const refreshToken = randomToken();
    const expiresAt = new Date(Date.now() + this.env.REFRESH_TOKEN_TTL * 1000);
    const record = await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        familyId,
        tokenHash: sha256(refreshToken),
        expiresAt,
        ip: client.ip ?? null,
        userAgent: client.userAgent?.slice(0, 255) ?? null,
      },
    });
    return {
      accessToken,
      accessTokenExpiresIn: this.env.JWT_ACCESS_TTL,
      refreshToken,
      refreshTokenExpiresAt: expiresAt.toISOString(),
      refreshTokenId: record.id,
    };
  }
}
