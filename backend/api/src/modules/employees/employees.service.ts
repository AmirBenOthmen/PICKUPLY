import { HttpStatus, Injectable } from '@nestjs/common';
import type { InviteEmployeeInput, UpdateEmployeeInput } from '@pickuply/validation';
import { AuditService } from '../../common/audit/audit.service.js';
import { AccessService } from '../../common/auth/access.service.js';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { Permission } from '../../common/auth/permissions.js';
import { AppError, forbidden, notFound } from '../../common/http/app-error.js';
import type { MemberRole } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthService } from '../auth/auth.service.js';
import { hashPassword } from '../auth/password.js';
import { randomToken } from '../auth/tokens.js';
import { MailService } from '../mail/mail.service.js';
import { PlanLimitsService } from '../restaurants/plan-limits.service.js';

const INVITE_TTL_MS = 7 * 24 * 3600 * 1000;
/** Who may manage whom: owners manage managers and staff; managers manage staff only. */
const CAN_MANAGE: Record<MemberRole, readonly MemberRole[]> = {
  OWNER: ['MANAGER', 'STAFF', 'CASHIER', 'COOK'],
  MANAGER: ['STAFF', 'CASHIER', 'COOK'],
  STAFF: [],
  CASHIER: [],
  COOK: [],
};

@Injectable()
export class EmployeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
    private readonly mail: MailService,
    private readonly limits: PlanLimitsService,
  ) {}

  async list(user: AuthUser, restaurantId: string) {
    await this.access.forRestaurant(user, restaurantId, Permission.EMPLOYEE_MANAGE);
    const members = await this.prisma.restaurantMember.findMany({
      where: { restaurantId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            phone: true,
            lastLoginAt: true,
          },
        },
        branches: { include: { branch: { select: { id: true, name: true } } } },
      },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    });
    return members.map((m) => ({
      id: m.id,
      role: m.role,
      active: m.active,
      createdAt: m.createdAt,
      user: m.user,
      branches: m.branches.map((b) => b.branch),
    }));
  }

  /**
   * Adds a team member. Existing PICKUPLY users are linked directly; new people get an account
   * with an unusable random password and an invitation code to choose their own password.
   */
  async invite(user: AuthUser, restaurantId: string, input: InviteEmployeeInput) {
    const access = await this.access.forRestaurant(user, restaurantId, Permission.EMPLOYEE_MANAGE);
    if (!CAN_MANAGE[access.role].includes(input.role))
      throw forbidden(`A ${access.role} cannot add a ${input.role}`);
    await this.assertBranches(restaurantId, input.branchIds);
    await this.limits.assertCanAddEmployee(restaurantId);

    let target = await this.prisma.user.findUnique({ where: { email: input.email } });
    let inviteCode: string | null = null;
    if (target) {
      const existing = await this.prisma.restaurantMember.findUnique({
        where: { userId_restaurantId: { userId: target.id, restaurantId } },
      });
      if (existing)
        throw new AppError(
          'ALREADY_MEMBER',
          'This person is already in your team',
          HttpStatus.CONFLICT,
        );
    } else {
      target = await this.prisma.user.create({
        data: {
          email: input.email,
          firstName: input.firstName,
          lastName: input.lastName,
          passwordHash: await hashPassword(randomToken()),
        },
      });
      inviteCode = await this.auth.createResetToken(target.id, INVITE_TTL_MS);
    }

    const member = await this.prisma.restaurantMember.create({
      data: {
        userId: target.id,
        restaurantId,
        role: input.role,
        branches: { create: input.branchIds.map((branchId) => ({ branchId })) },
      },
    });
    const restaurant = await this.prisma.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
      select: { name: true },
    });
    await this.mail.send({
      to: target.email,
      subject: `You have been added to ${restaurant.name} on PICKUPLY`,
      text: inviteCode
        ? `Welcome! Open the PICKUPLY Staff app, choose "Set my password" and enter this invitation code (valid 7 days):\n\n${inviteCode}`
        : `You can now sign in to the PICKUPLY Staff app with your existing account.`,
    });
    await this.audit.record({
      actorId: user.id,
      action: 'employee.invite',
      entityType: 'RestaurantMember',
      entityId: member.id,
      restaurantId,
      metadata: { role: input.role },
    });
    return { id: member.id, invited: inviteCode !== null };
  }

  async update(user: AuthUser, memberId: string, input: UpdateEmployeeInput) {
    const member = await this.prisma.restaurantMember.findUnique({ where: { id: memberId } });
    if (!member) throw notFound('Employee');
    const access = await this.access.forRestaurant(
      user,
      member.restaurantId,
      Permission.EMPLOYEE_MANAGE,
    );
    if (member.userId === user.id) throw forbidden('You cannot change your own role or access');
    if (!CAN_MANAGE[access.role].includes(member.role)) throw forbidden();
    if (input.role && !CAN_MANAGE[access.role].includes(input.role)) throw forbidden();
    if (input.branchIds) await this.assertBranches(member.restaurantId, input.branchIds);

    await this.prisma.$transaction(async (tx) => {
      await tx.restaurantMember.update({
        where: { id: memberId },
        data: {
          ...(input.role && { role: input.role }),
          ...(input.active !== undefined && { active: input.active }),
        },
      });
      if (input.branchIds) {
        await tx.employeeBranch.deleteMany({ where: { memberId } });
        await tx.employeeBranch.createMany({
          data: input.branchIds.map((branchId) => ({ memberId, branchId })),
        });
      }
      await this.audit.record(
        {
          actorId: user.id,
          action: 'employee.update',
          entityType: 'RestaurantMember',
          entityId: memberId,
          restaurantId: member.restaurantId,
          metadata: { ...input },
        },
        tx,
      );
    });
    return (await this.list(user, member.restaurantId)).find((m) => m.id === memberId);
  }

  private async assertBranches(restaurantId: string, branchIds: readonly string[]) {
    if (branchIds.length === 0) return;
    const count = await this.prisma.restaurantBranch.count({
      where: { id: { in: [...branchIds] }, restaurantId, deletedAt: null },
    });
    if (count !== new Set(branchIds).size) throw notFound('Branch');
  }
}
