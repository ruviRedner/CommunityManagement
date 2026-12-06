import { ParseMongoIdPipe } from '../../common/pipes/parse-mongo-id.pipe';
import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CreateChargeDto } from './dto/create-charge.dto';
import { ChargesService } from './charges.service';
import { Charge } from './schemas/charge.schema';

@ApiTags('Charges')
@Controller('charges')
export class ChargesController {
  constructor(private readonly chargesService: ChargesService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a new charge',
  })
  @ApiCreatedResponse({
    description: 'The charge was created successfully',
    type: Charge,
  })
  create(@Body() createChargeDto: CreateChargeDto) {
    return this.chargesService.create(createChargeDto);
  }

  @Get()
  @ApiOperation({
    summary: 'Get all charges',
  })
  findAll() {
    return this.chargesService.findAll();
  }

  @Patch(':id/pay')
  @ApiOperation({
    summary: 'Mark charge as paid',
  })
  markAsPaid(@Param('id', ParseMongoIdPipe) chargeId: string) {
    return this.chargesService.markAsPaid(chargeId);
  }
}
