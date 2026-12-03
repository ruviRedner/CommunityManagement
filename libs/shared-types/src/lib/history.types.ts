export type HistoryAction =
  | 'member_created'
  | 'guest_created'
  | 'charge_created'
  | 'charge_paid'
  | 'charge_whatsapp_reminder'
  | 'member_whatsapp_settings'
  | 'expense_created'
  | 'expense_deleted';

export type HistoryEntityType = 'member' | 'guest' | 'charge' | 'expense';

export interface HistoryRecord {
  _id: string;
  // Read responses may contain historical or future action values.
  action: string;
  title: string;
  description: string;
  entityType: string;
  entityId: string;
  // MongoDB Mixed data is not validated by this wire type.
  metadata?: unknown;
  createdAt?: string | null;
}

export interface HistoryPage {
  records: HistoryRecord[];
  nextCursor?: string;
}
