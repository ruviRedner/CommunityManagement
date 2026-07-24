import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { Member, MemberSchema } from '../members/schemas/member.schema';
import { ChargesController } from './charges.controller';
import { ChargesService } from './charges.service';
import { Charge, ChargeSchema } from './schemas/charge.schema';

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
    ]),
  ],
  controllers: [ChargesController],
  providers: [ChargesService],
})
export class ChargesModule {}