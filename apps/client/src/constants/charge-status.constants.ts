export const CHARGE_STATUS = {
  pending: 'pending',
  paid: 'paid',
} as const;

export type ChargeStatus =
  (typeof CHARGE_STATUS)[keyof typeof CHARGE_STATUS];