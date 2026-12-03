import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';

export function fakeWhatsAppEnabled(config: ConfigService): boolean {
  return (
    ['development', 'test'].includes(config.get('NODE_ENV') ?? '') &&
    config.get('WHATSAPP_REMINDER_MODE') === 'fake'
  );
}

export function requireFakeWhatsApp(config: ConfigService): void {
  if (!fakeWhatsAppEnabled(config)) throw new NotFoundException();
}

export function normalizeReminderPhone(value: unknown): string | null {
  if (typeof value !== 'string' || !/^[+0-9(). -]+$/.test(value.trim()))
    return null;
  const phone = parsePhoneNumberFromString(value.trim(), {
    defaultCountry: 'IL',
    extract: false,
  });
  return phone?.country === 'IL' && phone.isValid() ? phone.number : null;
}

export const REMINDER_CONSENT_VERSION = 'community-charge-reminders-v1';
export const FAKE_REMINDER_SENDER = 'קהילת הדגמה';
