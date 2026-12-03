import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type {
  ReminderAttemptState,
  ReminderBlockReason,
} from '@community-management/shared-types';
import type { HydratedDocument } from 'mongoose';

@Schema({ collection: 'whatsapp_reminder_attempts', versionKey: false })
export class WhatsAppReminderAttempt {
  @Prop({ required: true })
  chargeId!: string;

  @Prop({ required: true })
  requestId!: string;

  @Prop({ required: true })
  actor!: string;

  @Prop({ type: String, required: true })
  state!: ReminderAttemptState;

  @Prop({ required: true })
  startedAt!: Date;

  @Prop()
  finishedAt?: Date;

  @Prop({ type: String })
  reason?: ReminderBlockReason;

  @Prop()
  providerId?: string;

  @Prop()
  providerCode?: string;
}

export type ReminderAttemptDocument = HydratedDocument<WhatsAppReminderAttempt>;
export const WhatsAppReminderAttemptSchema = SchemaFactory.createForClass(
  WhatsAppReminderAttempt,
);
WhatsAppReminderAttemptSchema.index(
  { chargeId: 1, requestId: 1 },
  { unique: true },
);
