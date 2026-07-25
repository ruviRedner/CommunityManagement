import { Controller, Get } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import {
  DashboardService,
  DashboardSummary,
} from './dashboard.service';

@ApiTags('Dashboard')
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  @ApiOperation({
    summary: 'Get dashboard financial summary',
  })
  @ApiOkResponse({
    description: 'Dashboard summary returned successfully',
  })
  getSummary(): Promise<DashboardSummary> {
    return this.dashboardService.getSummary();
  }
}