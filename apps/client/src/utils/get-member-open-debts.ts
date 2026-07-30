import type { Charge } from '@community-management/shared-types';

export const getMemberOpenDebts = (
  charges: Charge[],
): ReadonlyMap<string, number> => {
  const debtsByMember = new Map<string, number>();

  charges.forEach((charge) => {
    if (charge.status !== 'pending' || !charge.memberId) {
      return;
    }

    const memberId = charge.memberId._id;
    const currentDebt = debtsByMember.get(memberId) ?? 0;

    debtsByMember.set(memberId, currentDebt + charge.amount);
  });

  return debtsByMember;
};
