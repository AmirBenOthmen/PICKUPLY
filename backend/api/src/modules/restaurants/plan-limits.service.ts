import { HttpStatus, Injectable } from '@nestjs/common';
import { AppError } from '../../common/http/app-error.js';
import { PrismaService } from '../../prisma/prisma.service.js';

/** Enforces subscription plan limits (SaaS model). No limit when the plan field is null. */
@Injectable()
export class PlanLimitsService {
  constructor(private readonly prisma: PrismaService) {}

  private async plan(restaurantId: string) {
    const sub = await this.prisma.subscription.findUnique({
      where: { restaurantId },
      include: { plan: true },
    });
    return sub?.plan ?? null;
  }

  async assertCanAddBranch(restaurantId: string): Promise<void> {
    const plan = await this.plan(restaurantId);
    if (plan?.maxBranches === null || plan?.maxBranches === undefined) return;
    const count = await this.prisma.restaurantBranch.count({
      where: { restaurantId, deletedAt: null },
    });
    if (count >= plan.maxBranches) {
      throw new AppError(
        'PLAN_LIMIT_BRANCHES',
        `Your ${plan.name} plan allows ${plan.maxBranches} branch(es)`,
        HttpStatus.PAYMENT_REQUIRED,
        { limit: plan.maxBranches },
      );
    }
  }

  async assertCanAddEmployee(restaurantId: string): Promise<void> {
    const plan = await this.plan(restaurantId);
    if (plan?.maxEmployees === null || plan?.maxEmployees === undefined) return;
    const count = await this.prisma.restaurantMember.count({
      where: { restaurantId, active: true },
    });
    if (count >= plan.maxEmployees) {
      throw new AppError(
        'PLAN_LIMIT_EMPLOYEES',
        `Your ${plan.name} plan allows ${plan.maxEmployees} team member(s)`,
        HttpStatus.PAYMENT_REQUIRED,
        { limit: plan.maxEmployees },
      );
    }
  }
}
