import type { MemberRole } from '@pickuply/shared-types';
import { usePreferences } from './preferences';
import { useMyBranches } from './queries';

/**
 * What a role may do in the staff app (D-070). Mirrors the API permissions
 * (backend/api/src/common/auth/permissions.ts); the API stays the real gate, this only hides what
 * would be refused.
 */
export interface Abilities {
  role: MemberRole;
  /** Till: enter and cash in orders. */
  sell: boolean;
  /** Kitchen: accept, prepare, mark ready, cancel, line statuses. */
  cook: boolean;
  /** Hand a ready order over to the customer. */
  handOver: boolean;
  /** Mark products sold out. */
  availability: boolean;
  /** Today's figures. */
  stats: boolean;
}

export function abilities(role: MemberRole): Abilities {
  const manager = role === 'OWNER' || role === 'MANAGER' || role === 'STAFF';
  return {
    role,
    sell: manager || role === 'CASHIER',
    cook: manager || role === 'COOK',
    handOver: true,
    availability: manager || role === 'COOK',
    stats: manager || role === 'CASHIER',
  };
}

/** Abilities at the selected branch: the server's answer when loaded, else the stored role. */
export function useAbilities(): Abilities {
  const branch = usePreferences((s) => s.branch);
  const branches = useMyBranches();
  const role = branches.data?.find((b) => b.id === branch?.id)?.role ?? branch?.role ?? 'STAFF';
  return abilities(role);
}
