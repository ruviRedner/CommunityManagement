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
  providers: [ChargesService, ChargeHistoryService],
})
export class ChargesModule {}
