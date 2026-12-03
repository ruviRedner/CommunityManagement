import type { ReminderAttemptState } from '@community-management/shared-types';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

import { Member } from '../../members/schemas/member.schema';
import { Guest } from '../../guests/schemas/guest.schema';
export type ChargeDocument = HydratedDocument<Charge>;

export const CHARGE_STATUS = {
  pending: 'pending',
  paid: 'paid',
} as const;

export type ChargeStatus = (typeof CHARGE_STATUS)[keyof typeof CHARGE_STATUS];

export const PAYER_TYPE = {
  member: 'member',
  guest: 'guest',
} as const;

export type PayerType = (typeof PAYER_TYPE)[keyof typeof PAYER_TYPE];
@Schema({
  collection: 'charges',
  timestamps: true,
  versionKey: false,
})
export class Charge {
  declare createdAt?: Date;
  @Prop({
    type: String,
    enum: Object.values(PAYER_TYPE),
    default: PAYER_TYPE.member,
    required: true,
    index: true,
  })
  payerType!: PayerType;

  @Prop({
    type: SchemaTypes.ObjectId,
    ref: Member.name,
    default: null,
    index: true,
  })
  memberId!: Types.ObjectId | null;

  @Prop({
    type: SchemaTypes.ObjectId,
    ref: Guest.name,
    default: null,
    index: true,
  })
  guestId!: Types.ObjectId | null;

  @Prop({
    required: true,
    min: 1,
  })
  amount!: number;

  @Prop({
    required: true,
    trim: true,
    maxlength: 200,
  })
  description!: string;

  @Prop({
    type: String,
    enum: Object.values(CHARGE_STATUS),
    default: CHARGE_STATUS.pending,
    required: true,
  })
  status!: ChargeStatus;

  @Prop({
    type: Date,
    default: null,
  })
  paidAt!: Date | null;

  @Prop({ type: { _id: false, currentAttemptId: String, state: String, startedAt: Date }, select: false })
  whatsappReminder?: { currentAttemptId: string; state: ReminderAttemptState; startedAt: Date };

}

export const ChargeSchema = SchemaFactory.createForClass(Charge);
