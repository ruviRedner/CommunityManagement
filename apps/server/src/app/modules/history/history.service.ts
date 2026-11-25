import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, ClientSession } from 'mongoose';

import { HISTORY_RECORD_LIMIT } from './constants/history.constants';
import type { CreateHistoryRecordInput } from './interfaces/create-history-record.interface';
import {
  HistoryRecord,
  HistoryRecordDocument,
} from './schemas/history-record.schema';

@Injectable()
export class HistoryService {
  constructor(
    @InjectModel(HistoryRecord.name)
    private readonly historyModel: Model<HistoryRecordDocument>,
  ) {}

  async create(
    input: CreateHistoryRecordInput,
    session?: ClientSession,
  ): Promise<HistoryRecordDocument> {
    const historyRecord = new this.historyModel(input);

    return historyRecord.save({ session });
  }

  async findAll(): Promise<HistoryRecordDocument[]> {
    return this.historyModel
      .find()
      .sort({ createdAt: -1 })
      .limit(HISTORY_RECORD_LIMIT)
      .exec();
  }
}
