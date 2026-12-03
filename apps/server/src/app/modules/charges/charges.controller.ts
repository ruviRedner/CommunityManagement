import { SendWhatsAppReminderDto } from './dto/send-whatsapp-reminder.dto';
import { WhatsAppRemindersService } from './services/whatsapp-reminders.service';
import { ParseMongoIdPipe } from '../../common/pipes/parse-mongo-id.pipe';
import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CreateChargeDto } from './dto/create-charge.dto';
import { ChargesService } from './charges.service';
import { Charge } from './schemas/charge.schema';

@ApiTags('Charges')
@Controller('charges')
export class ChargesController {
  constructor(
    private readonly chargesService: ChargesService,
    private readonly reminders: WhatsAppRemindersService,
  ) {}

  @Get(':id/whatsapp-reminder')
  reminderPreview(@Param('id', ParseMongoIdPipe) id: string) {
    return this.reminders.preview(id);
  }

  @Post(':id/whatsapp-reminder')
  sendReminder(@Param('id', ParseMongoIdPipe) id: string, @Body() input: SendWhatsAppReminderDto) {
    return this.reminders.send(id, input);
  }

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
  async findAll() {
    const [charges, availability] = await Promise.all([
      this.chargesService.findAll(),
      this.reminders.availability(),
    ]);
    return charges.map((charge) => {
      const reminder = availability.get(String(charge._id));
      return reminder && charge.status === 'pending'
        ? { ...charge.toObject(), whatsappReminder: reminder }
        : charge;
    });
  }

  @Patch(':id/pay')
  @ApiOperation({
    summary: 'Mark charge as paid',
  })
  markAsPaid(@Param('id', ParseMongoIdPipe) chargeId: string) {
    return this.chargesService.markAsPaid(chargeId);
  }
}
