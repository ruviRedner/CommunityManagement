import type { Charge } from '@community-management/shared-types';

export interface MemberChargeGroup {
  memberId: string;
  memberName: string;
  phone: string;
  charges: Charge[];
  totalPendingAmount: number;
}

export const groupChargesByMember = (
  charges: Charge[],
): MemberChargeGroup[] => {
  const groups = new Map<string, MemberChargeGroup>();

  charges.forEach((charge) => {
    const memberId = charge.memberId._id;
    const existingGroup = groups.get(memberId);

    const pendingAmount =
      charge.status === 'pending' ? charge.amount : 0;

    if (existingGroup) {
      existingGroup.charges.push(charge);
      existingGroup.totalPendingAmount += pendingAmount;

      return;
    }

    groups.set(memberId, {
      memberId,
      memberName: `${charge.memberId.firstName} ${charge.memberId.lastName}`,
      phone: charge.memberId.phone,
      charges: [charge],
      totalPendingAmount: pendingAmount,
    });
  });

  return Array.from(groups.values());
};