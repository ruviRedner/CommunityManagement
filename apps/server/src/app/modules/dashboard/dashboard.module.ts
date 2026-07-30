import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { Charge, ChargeSchema } from '../charges/schemas/charge.schema';
import { Expense, ExpenseSchema } from '../expenses/schemas/expense.schema';
import { Member, MemberSchema } from '../members/schemas/member.schema';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Charge.name,
        schema: ChargeSchema,
      },
      {
        name: Expense.name,
        schema: ExpenseSchema,
      },
      {
        name: Member.name,
        schema: MemberSchema,
      },
    ]),
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
