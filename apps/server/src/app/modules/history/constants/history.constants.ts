export const HISTORY_ACTION = {
  memberCreated: 'member_created',
  guestCreated: 'guest_created',
  chargeCreated: 'charge_created',
  chargePaid: 'charge_paid',
  chargeWhatsappReminder: 'charge_whatsapp_reminder',
  memberWhatsappSettings: 'member_whatsapp_settings',
  expenseCreated: 'expense_created',
  expenseDeleted: 'expense_deleted',
} as const;

export type HistoryAction =
  (typeof HISTORY_ACTION)[keyof typeof HISTORY_ACTION];

export const HISTORY_ENTITY_TYPE = {
  member: 'member',
  guest: 'guest',
  charge: 'charge',
  expense: 'expense',
} as const;

export type HistoryEntityType =
  (typeof HISTORY_ENTITY_TYPE)[keyof typeof HISTORY_ENTITY_TYPE];

export const HISTORY_RECORD_LIMIT = 100;
