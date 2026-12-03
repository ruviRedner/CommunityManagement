export type ReminderBlockReason =
  | 'paid'
  | 'member_unavailable'
  | 'phone_missing'
  | 'phone_invalid'
  | 'consent_missing'
  | 'consent_revoked'
  | 'ambiguous_charge'
  | 'charge_invalid'
  | 'preview_changed'
  | 'verification_unavailable'
  | 'attempt_blocked';

export type ReminderAttemptState =
  | 'in_progress'
  | 'accepted'
  | 'rejected'
  | 'unknown'
  | 'cancelled_before_send';

export interface ReminderAttemptResult {
  state: ReminderAttemptState;
  simulated: true;
  reason?: ReminderBlockReason;
}

export interface ReminderAvailability {
  reason?: ReminderBlockReason;
  attempt?: ReminderAttemptResult;
}

export interface ReminderPreview {
  version: string;
  recipient: string;
  maskedPhone: string;
  description: string;
  amount: string;
  date: string;
  message: string;
  simulated: true;
}

export interface ReminderMemberSettings {
  phone: string;
  consent: 'missing' | 'active' | 'revoked';
}

export type ReminderMemberUpdate =
  | { action: 'phone'; phone: string }
  | { action: 'record'; phone: string; evidence: string; givenAt: string }
  | { action: 'revoke'; phone: string };

const jerusalemDate = new Intl.DateTimeFormat('he-IL', {
  timeZone: 'Asia/Jerusalem',
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
});

export function formatReminderDate(date: Date | string): string {
  const value = new Date(date);
  return Number.isFinite(value.getTime()) ? jerusalemDate.format(value) : '—';
}
