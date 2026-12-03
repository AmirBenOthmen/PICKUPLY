import { createParamDecorator, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { PlatformRole } from '@pickuply/shared-types';
import type { AuthUser } from './auth-user.js';

export const IS_PUBLIC = 'isPublic';
/** Opt a route out of authentication (every route is private by default). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const PLATFORM_ROLES = 'platformRoles';
/** Restrict a route to platform roles (e.g. SUPER_ADMIN). */
export const RequirePlatformRole = (...roles: PlatformRole[]) => SetMetadata(PLATFORM_ROLES, roles);

/** Injects the authenticated user (or undefined on public routes without a token). */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser | undefined =>
    ctx.switchToHttp().getRequest<{ user?: AuthUser }>().user,
);
