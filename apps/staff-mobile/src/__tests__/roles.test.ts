import { MEMBER_ROLES } from '@pickuply/shared-types';
import { abilities } from '../lib/roles';

jest.mock('../lib/queries', () => ({ useMyBranches: () => ({ data: undefined }) }));

describe('staff roles (D-070)', () => {
  it('gives the cashier the till and today’s figures, not the kitchen', () => {
    expect(abilities('CASHIER')).toMatchObject({
      sell: true,
      cook: false,
      handOver: true,
      availability: false,
      stats: true,
    });
  });

  it('gives the cook the kitchen and the menu availability, not the till', () => {
    expect(abilities('COOK')).toMatchObject({
      sell: false,
      cook: true,
      handOver: true,
      availability: true,
      stats: false,
    });
  });

  it('keeps all-round staff, managers and owners on every screen', () => {
    for (const role of ['STAFF', 'MANAGER', 'OWNER'] as const) {
      const a = abilities(role);
      expect([a.sell, a.cook, a.handOver, a.availability, a.stats]).toEqual([
        true,
        true,
        true,
        true,
        true,
      ]);
    }
  });

  it('lets every role hand a ready order over', () => {
    for (const role of MEMBER_ROLES) expect(abilities(role).handOver).toBe(true);
  });
});
