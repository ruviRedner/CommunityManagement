import { Body, Controller, Get, Post } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { CreateGuestDto } from './dto/create-guest.dto';
import { GuestsService } from './guests.service';
import { Guest } from './schemas/guest.schema';

@ApiTags('Guests')
@Controller('guests')
export class GuestsController {
  constructor(private readonly guestsService: GuestsService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a new guest',
  })
  @ApiCreatedResponse({
    description: 'The guest was created successfully',
    type: Guest,
  })
  create(@Body() createGuestDto: CreateGuestDto) {
    return this.guestsService.create(createGuestDto);
  }

  @Get('recent')
  @ApiOperation({
    summary: 'Get recently used guests',
  })
  @ApiOkResponse({
    type: Guest,
    isArray: true,
  })
  findRecent() {
    return this.guestsService.findRecent();
  }
}
