import type { Charge, ChargeMutationResponse, CreateMemberInput, HistoryAction, HistoryRecord, Member } from '@community-management/shared-types';
// eslint-disable-next-line @nx/enforce-module-boundaries
import { HISTORY_ACTION } from '../../../server/src/app/modules/history/constants/history.constants';

// eslint-disable-next-line @nx/enforce-module-boundaries
import { groupChargesByPayer } from '../../../client/src/utils/group-charges-by-payer';

// Compiled by the server-e2e TypeScript check; never execute these assignments.
function checkContracts(mutation: ChargeMutationResponse, member: Member) {
  // @ts-expect-error Mutation IDs are not populated payer objects.
  const populated: Charge = mutation;
  const notes: string | null = member.notes;
  return { populated, notes };
}
void checkContracts;

it('covers every backend history action and nullable/opaque wire values', () => {
  const actions = {
    member_created: true, guest_created: true, charge_created: true,
    charge_paid: true, expense_created: true, expense_deleted: true,
    charge_whatsapp_reminder: true,
    member_whatsapp_settings: true,
  } satisfies Record<HistoryAction, boolean>;
  expect(Object.keys(actions).sort()).toEqual(Object.values(HISTORY_ACTION).sort());
  const input: CreateMemberInput = { firstName: 'Test', lastName: 'Member', phone: '0501234567', notes: null };
  const record: HistoryRecord = { _id: 'synthetic', action: 'future_action', entityType: 'future_entity', entityId: 'synthetic', title: 'Title', description: 'Unchanged', metadata: null, createdAt: null };
  expect(input.notes).toBeNull();
  expect(record.description).toBe('Unchanged');
});

it('uses stable per-charge fallback keys without selecting an unrelated payer field', () => {
  const charge = (id: string): Charge => ({
    _id: id, payerType: 'guest', guestId: null,
    memberId: { _id: 'unrelated', firstName: 'Wrong', lastName: 'Identity', phone: '0501234567' },
    amount: 1.15, description: 'Synthetic', status: 'pending', paidAt: null,
    createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
  });
  const charges = [charge('first'), charge('second')];
  const forward = groupChargesByPayer(charges);
  const reverse = groupChargesByPayer([...charges].reverse());
  expect(forward).toHaveLength(2);
  expect(new Set(forward.map(group => group.payerId)).size).toBe(2);
  expect(reverse.map(group => group.payerId).sort()).toEqual(forward.map(group => group.payerId).sort());
  for (const group of forward) {
    expect(group.payerName).toBe('פרטי משלם לא זמינים');
    expect(group.phone).toBe('');
    expect(group.charges).toHaveLength(1);
    expect(group.totalPendingAmount).toBe(1.15);
  }
});
