import { Controller, Get } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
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
}