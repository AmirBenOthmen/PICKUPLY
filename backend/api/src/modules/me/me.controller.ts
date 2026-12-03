import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { updateProfileSchema, type UpdateProfileInput } from '@pickuply/validation';
import { AccessService } from '../../common/auth/access.service.js';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser } from '../../common/auth/decorators.js';
import { Permission } from '../../common/auth/permissions.js';
import { ApiZodBody } from '../../common/http/openapi.js';
import { ZodPipe } from '../../common/http/zod.pipe.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { publicUser } from '../auth/auth.service.js';

@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class MeController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
  ) {}

  @Get()
  async me(@CurrentUser() user: AuthUser) {
    const u = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      include: {
        loyaltyAccount: { select: { points: true, lifetimePoints: true } },
        memberships: {
          where: { active: true, restaurant: { deletedAt: null } },
          select: {
            id: true,
            role: true,
            restaurant: {
              select: { id: true, name: true, slug: true, logoUrl: true, status: true },
            },
          },
        },
      },
    });
    return {
      ...publicUser(u),
      loyalty: u.loyaltyAccount ?? { points: 0, lifetimePoints: 0 },
      memberships: u.memberships,
    };
  }

  @Patch()
  @ApiZodBody(updateProfileSchema)
  async update(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(updateProfileSchema)) body: UpdateProfileInput,
  ) {
    const u = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        ...(body.firstName !== undefined && { firstName: body.firstName }),
        ...(body.lastName !== undefined && { lastName: body.lastName }),
        ...(body.phone !== undefined && { phone: body.phone }),
        ...(body.locale !== undefined && { locale: body.locale }),
      },
    });
    return publicUser(u);
  }

  /** Branches where the user can work (staff app branch picker). */
  @Get('branches')
  branches(@CurrentUser() user: AuthUser) {
    return this.access.accessibleBranches(user, Permission.ORDER_VIEW);
  }
}
