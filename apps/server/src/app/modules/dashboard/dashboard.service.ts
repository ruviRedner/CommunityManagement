import {
  addAgorot,
  amountToAgorot,
  fromAgorot,
  subtractAgorot,
} from '@community-management/shared-types';
import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import {
  CHARGE_STATUS,
  Charge,
  ChargeDocument,
  type ChargeStatus,
} from '../charges/schemas/charge.schema';
import { Expense, ExpenseDocument } from '../expenses/schemas/expense.schema';
import { Member, MemberDocument } from '../members/schemas/member.schema';

// A fixed batch and projection bound memory independently of collection size.
async function sumCursor(
  cursor: AsyncIterable<{ amount: unknown }> & { close(): Promise<void> },
): Promise<bigint> {
  let total = BigInt(0);
  try {
    for await (const record of cursor) {
      total = addAgorot(total, amountToAgorot(record.amount));
    }
    return total;
  } finally {
    await cursor.close();
  }
}

export interface DashboardSummary {
  balance: number;
  openDebts: number;
  paidIncome: number;
  expenses: number;
  membersCount: number;
}

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(Charge.name)
    private readonly chargeModel: Model<ChargeDocument>,

    @InjectModel(Expense.name)
    private readonly expenseModel: Model<ExpenseDocument>,

    @InjectModel(Member.name)
    private readonly memberModel: Model<MemberDocument>,
  ) {}

  async getSummary(): Promise<DashboardSummary> {
    // Finish/close each scan before starting the next, including on rejection.
    const paidIncome = await this.sumCharges(CHARGE_STATUS.paid);
    const openDebts = await this.sumCharges(CHARGE_STATUS.pending);
    const expenses = await this.sumExpenses();
    const membersCount = await this.memberModel.countDocuments().exec();

    return {
      balance: fromAgorot(subtractAgorot(paidIncome, expenses)),
      openDebts: fromAgorot(openDebts),
      paidIncome: fromAgorot(paidIncome),
      expenses: fromAgorot(expenses),
      membersCount,
    };
  }

  private sumCharges(status: ChargeStatus): Promise<bigint> {
    return sumCursor(
      this.chargeModel
        .find({ status })
        .select({ amount: 1, _id: 0 })
        .lean()
        .cursor({ batchSize: 100 }),
    );
  }

  private sumExpenses(): Promise<bigint> {
    return sumCursor(
      this.expenseModel
        .find()
        .select({ amount: 1, _id: 0 })
        .lean()
        .cursor({ batchSize: 100 }),
    );
  }
}
