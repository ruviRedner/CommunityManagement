import { trySumAmounts } from '@community-management/shared-types';
import type { Charge, PayerType } from '@community-management/shared-types';

export interface PayerChargeGroup {
  payerId: string;
  payerType: PayerType;
  payerName: string;
  phone: string;
  note?: string;
  charges: Charge[];
  totalPendingAmount: number | null;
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

  if (charge.payerType === 'member' && charge.memberId) {
    return {
      payerId: charge.memberId._id,
      payerName: `${charge.memberId.firstName} ${charge.memberId.lastName}`,
      phone: charge.memberId.phone,
    };
  }

  return null;
};

export const groupChargesByPayer = (charges: Charge[]): PayerChargeGroup[] => {
  const groups = new Map<string, PayerChargeGroup>();

  charges.forEach((charge) => {
    const payer = getPayerDetails(charge) ?? {
      // Population loses the original missing reference: never invent a shared payer.
      payerId: `unresolved-charge:${charge._id}`,
      payerName: 'פרטי משלם לא זמינים',
      phone: '',
    };

    const groupKey = `${charge.payerType}-${payer.payerId}`;
    const existingGroup = groups.get(groupKey);

    if (existingGroup) {
      existingGroup.charges.push(charge);
      return;
    }

    groups.set(groupKey, {
      ...payer,
      payerType: charge.payerType,
      charges: [charge],
      totalPendingAmount: 0,
    });
  });

  return Array.from(groups.values(), (group) => ({
    ...group,
    totalPendingAmount: trySumAmounts(group.charges.filter((charge) => charge.status === 'pending').map((charge) => charge.amount)),
  }));
};
