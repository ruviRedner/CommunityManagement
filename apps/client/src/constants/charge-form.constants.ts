export const CHARGE_PAYER_OPTION = {
  member: 'member',
  existingGuest: 'existingGuest',
  newGuest: 'newGuest',
} as const;

export type ChargePayerOption =
  (typeof CHARGE_PAYER_OPTION)[keyof typeof CHARGE_PAYER_OPTION];
