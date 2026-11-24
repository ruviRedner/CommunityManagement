import {
  addAgorot,
  amountToAgorot,
  fromAgorot,
  type Charge,
} from '@community-management/shared-types';

export const getMemberOpenDebts = (
  charges: Charge[],
): ReadonlyMap<string, number | null> => {
  const unitsByMember = new Map<string, bigint | null>();
  for (const charge of charges) {
    if (charge.status !== 'pending' || !charge.memberId) continue;
    const id = charge.memberId._id;
    const current = unitsByMember.get(id);
    if (current === null) continue;
    try {
      unitsByMember.set(
        id,
        addAgorot(current ?? BigInt(0), amountToAgorot(charge.amount)),
      );
    } catch {
      unitsByMember.set(id, null);
    }
  }
  return new Map(
    Array.from(unitsByMember, ([id, units]) => [
      id,
      units === null ? null : fromAgorot(units),
    ]),
  );
};
