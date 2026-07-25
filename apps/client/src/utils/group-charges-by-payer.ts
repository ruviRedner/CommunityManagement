import type {
  Charge,
  PayerType,
} from '@community-management/shared-types';

export interface PayerChargeGroup {
  payerId: string;
  payerType: PayerType;
  payerName: string;
  phone: string;
  note?: string;
  charges: Charge[];
  totalPendingAmount: number;
}

const getPayerDetails = (charge: Charge) => {
  if (charge.payerType === 'guest' && charge.guestId) {
    return {
      payerId: charge.guestId._id,
      payerName: charge.guestId.fullName,
      phone: charge.guestId.phone,
      note: charge.guestId.note,
    };
  }

  if (charge.memberId) {
    return {
      payerId: charge.memberId._id,
      payerName: `${charge.memberId.firstName} ${charge.memberId.lastName}`,
      phone: charge.memberId.phone,
    };
  }

  return null;
};

export const groupChargesByPayer = (
  charges: Charge[],
): PayerChargeGroup[] => {
  const groups = new Map<string, PayerChargeGroup>();

  charges.forEach((charge) => {
    const payer = getPayerDetails(charge);

    if (!payer) {
      return;
    }

    const groupKey = `${charge.payerType}-${payer.payerId}`;
    const existingGroup = groups.get(groupKey);
    const pendingAmount = charge.status === 'pending' ? charge.amount : 0;

    if (existingGroup) {
      existingGroup.charges.push(charge);
      existingGroup.totalPendingAmount += pendingAmount;
      return;
    }

    groups.set(groupKey, {
      ...payer,
      payerType: charge.payerType,
      charges: [charge],
      totalPendingAmount: pendingAmount,
    });
  });

  return Array.from(groups.values());
};