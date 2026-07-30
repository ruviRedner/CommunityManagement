import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { HistoryController } from './history.controller';
import { HistoryService } from './history.service';
import {
  HistoryRecord,
  HistoryRecordSchema,
} from './schemas/history-record.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: HistoryRecord.name,
        schema: HistoryRecordSchema,
      },
    ]),
  ],
  controllers: [HistoryController],
  providers: [HistoryService],
  exports: [HistoryService],
})
export class HistoryModule {}
