import { FakeWhatsAppProvider } from '../whatsapp/fake-whatsapp.provider';
import { WhatsAppReminderAttempt, WhatsAppReminderAttemptSchema } from './schemas/whatsapp-reminder-attempt.schema';
import { WhatsAppRemindersService } from './services/whatsapp-reminders.service';
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { Member, MemberSchema } from '../members/schemas/member.schema';
import { ChargesController } from './charges.controller';
import { ChargesService } from './charges.service';
import { Charge, ChargeSchema } from './schemas/charge.schema';
import { Guest, GuestSchema } from '../guests/schemas/guest.schema';
import { HistoryModule } from '../history/history.module';
import { ChargeHistoryService } from './services/charge-history.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: WhatsAppReminderAttempt.name, schema: WhatsAppReminderAttemptSchema },
      {
        name: Charge.name,
        schema: ChargeSchema,
      },
      {
        name: Member.name,
        schema: MemberSchema,
      },
      {
        name: Guest.name,
        schema: GuestSchema,
      },
    ]),
    HistoryModule,
  ],
  controllers: [ChargesController],
  providers: [ChargesService, ChargeHistoryService, WhatsAppRemindersService, FakeWhatsAppProvider],
})
export class ChargesModule {}
