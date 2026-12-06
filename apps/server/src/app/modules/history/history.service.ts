import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, ClientSession, Types } from 'mongoose';

import { HISTORY_RECORD_LIMIT } from './constants/history.constants';
import type { CreateHistoryRecordInput } from './interfaces/create-history-record.interface';
import {
  HistoryRecord,
  HistoryRecordDocument,
} from './schemas/history-record.schema';

const cursorPattern =
  /^(null|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)~([0-9a-f]{24})$/;

function parseCursor(value: unknown) {
  const match = typeof value === 'string' && cursorPattern.exec(value);
  if (!match || match[0] !== value) {
    throw new BadRequestException('Invalid history cursor');
  }

  const [, timestamp, id] = match;
  const createdAt = timestamp === 'null' ? null : new Date(timestamp);
  if (
    createdAt &&
    (!Number.isFinite(createdAt.getTime()) ||
      createdAt.toISOString() !== timestamp)
  ) {
    throw new BadRequestException('Invalid history cursor');
  }
  return { createdAt, id: new Types.ObjectId(id) };
}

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

  async findPage(cursor?: unknown) {
    const boundary = cursor === undefined ? undefined : parseCursor(cursor);
    const query = this.historyModel.find();
    if (boundary) {
      const { createdAt, id } = boundary;
      if (createdAt === null) {
        query.where({ createdAt: null, _id: { $lt: id } });
      } else {
        query.or([
          { createdAt: { $lt: createdAt } },
          { createdAt, _id: { $lt: id } },
          // MongoDB's date comparison excludes older missing or null dates.
          { createdAt: null },
        ]);
      }
    }

    const rows = await query
      .sort({ createdAt: -1, _id: -1 })
      .limit(HISTORY_RECORD_LIMIT + 1)
      .exec();

    const records = rows.slice(0, HISTORY_RECORD_LIMIT);
    if (rows.length <= HISTORY_RECORD_LIMIT) return { records };

    const last = records[records.length - 1];
    return {
      records,
      nextCursor: `${last.createdAt?.toISOString() ?? 'null'}~${last._id.toHexString()}`,
    };
  }

  async findAll(): Promise<HistoryRecordDocument[]> {
    return this.historyModel
      .find()
      .sort({ createdAt: -1 })
      .limit(HISTORY_RECORD_LIMIT)
      .exec();
  }
}
