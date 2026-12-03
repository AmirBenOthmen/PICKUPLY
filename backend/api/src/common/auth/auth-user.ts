import type { PlatformRole } from '@pickuply/shared-types';

/** The authenticated principal attached to each request by the JWT guard. */
export interface AuthUser {
  id: string;
  email: string;
  platformRole: PlatformRole;
}

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: PlatformRole;
}
