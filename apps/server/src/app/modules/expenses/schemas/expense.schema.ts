import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ExpenseDocument = HydratedDocument<Expense>;

@Schema({
  collection: 'expenses',
  timestamps: true,
  versionKey: false,
})
export class Expense {
  @Prop({
    required: true,
    trim: true,
    maxlength: 100,
  })
  title!: string;

  @Prop({
    required: true,
    min: 1,
  })
  amount!: number;

  @Prop({
    required: true,
    trim: true,
    maxlength: 300,
  })
  description!: string;

  @Prop({
    type: Date,
    required: true,
  })
  expenseDate!: Date;
}

export const ExpenseSchema = SchemaFactory.createForClass(Expense);
