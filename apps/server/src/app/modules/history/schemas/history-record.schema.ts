import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes } from 'mongoose';

import {
  HISTORY_ACTION,
  HISTORY_ENTITY_TYPE,
  type HistoryAction,
  type HistoryEntityType,
} from '../constants/history.constants';

export type HistoryRecordDocument = HydratedDocument<HistoryRecord>;

@Schema({
  collection: 'history',
  timestamps: {
    createdAt: true,
    updatedAt: false,
  },
  versionKey: false,
})
export class HistoryRecord {
  declare createdAt?: Date | null;

  @Prop({
    type: String,
    enum: Object.values(HISTORY_ACTION),
    required: true,
    index: true,
  })
  action!: HistoryAction;

  @Prop({
    required: true,
    trim: true,
    maxlength: 150,
  })
  title!: string;

  @Prop({
    required: true,
    trim: true,
    maxlength: 500,
  })
  description!: string;

  @Prop({
    type: String,
    enum: Object.values(HISTORY_ENTITY_TYPE),
    required: true,
    index: true,
  })
  entityType!: HistoryEntityType;

  @Prop({
    required: true,
    index: true,
  })
  entityId!: string;

  @Prop({
    type: SchemaTypes.Mixed,
    default: {},
  })
  metadata!: Record<string, unknown>;
}

export const HistoryRecordSchema = SchemaFactory.createForClass(HistoryRecord);

HistoryRecordSchema.index({ createdAt: -1 });
HistoryRecordSchema.index({ entityType: 1, entityId: 1 });
