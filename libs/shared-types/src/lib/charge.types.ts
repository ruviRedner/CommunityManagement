import type { ReminderAvailability } from './whatsapp-reminder.types';
import { ChargeMember } from './member.type';

export type PayerType = 'member' | 'guest';
export type ChargeStatus = 'pending' | 'paid';

export interface ChargeGuest {
  _id: string;
  fullName: string;
  phone: string;
  note: string;
}

export interface Charge {
  _id: string;
  payerType: PayerType;
  memberId: ChargeMember | null;
  guestId: ChargeGuest | null;
  amount: number;
  description: string;
  status: ChargeStatus;
  whatsappReminder?: ReminderAvailability;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateChargeInput {
  payerType: PayerType;
  memberId?: string;
  guestId?: string;
  amount: number;
  description: string;
}

/** POST /charges and PATCH /charges/:id/pay return unpopulated IDs. */
export interface ChargeMutationResponse extends Omit<Charge, 'memberId' | 'guestId'> {
  memberId: string | null;
  guestId: string | null;
}
