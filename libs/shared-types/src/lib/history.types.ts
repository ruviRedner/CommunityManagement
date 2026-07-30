export type HistoryAction =
  | 'member_created'
  | 'guest_created'
  | 'charge_created'
  | 'charge_paid'
  | 'expense_created';

export interface HistoryRecord {
  _id: string;
  action: HistoryAction;
  title: string;
  description: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}
