import { type CanActivate, type ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { PlatformRole } from '@pickuply/shared-types';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AppError, forbidden } from '../http/app-error.js';
import type { AccessTokenPayload, AuthUser } from './auth-user.js';
import { IS_PUBLIC, PLATFORM_ROLES } from './decorators.js';

const unauthenticated = () =>
  new AppError('UNAUTHENTICATED', 'Authentication required', HttpStatus.UNAUTHORIZED);

export function bearerToken(header: string | undefined): string | undefined {
  if (!header) return undefined;
  const [scheme, token] = header.split(' ');
  return scheme?.toLowerCase() === 'bearer' && token ? token : undefined;
}

/**
 * Global guard: verifies the access token, then checks the account is still active
 * (so suspension takes effect immediately, not when the token expires).
 * Public routes still get `req.user` when a valid token is sent.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;
    const targets = [context.getHandler(), context.getClass()];
    const isPublic = this.reflector.getAllAndOverride<boolean | undefined>(IS_PUBLIC, targets);
    const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const token = bearerToken(req.headers.authorization);

    if (!token) {
      if (isPublic) return true;
      throw unauthenticated();
    }

    const user = await this.authenticate(token);
    if (!user) {
      if (isPublic) return true;
      throw unauthenticated();
    }
    req.user = user;

    const roles = this.reflector.getAllAndOverride<PlatformRole[] | undefined>(
      PLATFORM_ROLES,
      targets,
    );
    if (roles?.length && !roles.includes(user.platformRole)) throw forbidden();
    return true;
  }

  async authenticate(token: string): Promise<AuthUser | null> {
    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token);
    } catch {
      return null;
    }
    const user = await this.prisma.user.findFirst({
      where: { id: payload.sub, deletedAt: null, status: 'ACTIVE' },
      select: { id: true, email: true, platformRole: true },
    });
    return user;
  }
}
