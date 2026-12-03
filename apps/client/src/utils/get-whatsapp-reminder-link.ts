import {
  formatAmount,
  isMoneyAmount,
} from '@community-management/shared-types';

// Match the shape of Israeli mobile, geographic and VoIP numbers.
const israeliPhone =
  /^(?:0|\+972[ -]?)(5[0123458][ -]?\d{7}|7[2-9][ -]?\d{7}|[23489][ -]?\d{7})$/;

export function getWhatsAppReminderLink(
  phone: unknown,
  amount: number,
): string | undefined {
  if (typeof phone !== 'string' || !isMoneyAmount(amount)) return undefined;
  const match = israeliPhone.exec(phone.trim());
  if (!match) return undefined;

  const recipient = `972${match[1].replace(/[ -]/g, '')}`;
  const message = `שלום, רצינו להזכיר שיש לך חיוב פתוח בסך ${formatAmount(amount)} בקהילה. אם כבר שילמת, אפשר לעדכן אותנו כאן. תודה!`;
  return `https://wa.me/${recipient}?text=${encodeURIComponent(message)}`;
}
