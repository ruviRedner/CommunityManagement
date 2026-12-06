import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';

import { HistoryService } from './history.service';
import { HistoryRecord } from './schemas/history-record.schema';

@ApiTags('History')
@Controller('history')
export class HistoryController {
  constructor(private readonly historyService: HistoryService) {}

  @Get()
  @ApiOperation({
    summary: 'Get system history',
  })
  @ApiOkResponse({
    description: 'History records returned successfully',
    type: HistoryRecord,
    isArray: true,
  })
  findAll() {
    return this.historyService.findAll();
  }

  @Get('page')
  @ApiOperation({ summary: 'Get up to 100 history records, newest first' })
  @ApiQuery({ name: 'cursor', required: false, type: String })
  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['records'],
      properties: {
        records: { type: 'array', items: { type: 'object' } },
        nextCursor: { type: 'string' },
      },
    },
  })
  findPage(@Query('cursor') cursor?: unknown) {
    return this.historyService.findPage(cursor);
  }
}
