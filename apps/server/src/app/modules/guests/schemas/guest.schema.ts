import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type GuestDocument = HydratedDocument<Guest>;

@Schema({
  collection: 'guests',
  timestamps: true,
  versionKey: false,
})
export class Guest {
  @Prop({
    required: true,
    trim: true,
    maxlength: 100,
  })
  fullName!: string;

  @Prop({
    required: true,
    trim: true,
    maxlength: 20,
  })
  phone!: string;

  @Prop({
    required: true,
    trim: true,
    maxlength: 300,
  })
  note!: string;

  @Prop({
    type: Date,
    required: true,
    default: Date.now,
    index: true,
  })
  lastUsedAt!: Date;
}

export const GuestSchema = SchemaFactory.createForClass(Guest);

GuestSchema.index({
  phone: 1,
});

GuestSchema.index({
  lastUsedAt: -1,
});
