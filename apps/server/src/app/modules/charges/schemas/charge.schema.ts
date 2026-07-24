import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

import { Member } from '../../members/schemas/member.schema';

export type ChargeDocument = HydratedDocument<Charge>;

export const CHARGE_STATUS = {
  pending: 'pending',
  paid: 'paid',
} as const;

export type ChargeStatus =
  (typeof CHARGE_STATUS)[keyof typeof CHARGE_STATUS];

@Schema({
  collection: 'charges',
  timestamps: true,
  versionKey: false,
})
export class Charge {
  @Prop({
    type: SchemaTypes.ObjectId,
    ref: Member.name,
    required: true,
    index: true,
  })
  memberId!: Types.ObjectId;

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
}

export const ChargeSchema = SchemaFactory.createForClass(Charge);