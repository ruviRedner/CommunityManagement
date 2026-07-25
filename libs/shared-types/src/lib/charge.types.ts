import { ChargeMember } from "./member.type";

export type ChargeStatus = 'pending' | 'paid';

export interface Charge {
  _id: string;
  memberId: ChargeMember;
  amount: number;
  description: string;
  status: ChargeStatus;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateChargeInput {
  memberId: string;
  amount: number;
  description: string;
}