import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import {
  CHARGE_STATUS,
  Charge,
  ChargeDocument,
} from '../charges/schemas/charge.schema';
import {
  Expense,
  ExpenseDocument,
} from '../expenses/schemas/expense.schema';
import {
  Member,
  MemberDocument,
} from '../members/schemas/member.schema';

interface SumResult {
  total: number;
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
    const [paidIncome, openDebts, expenses, membersCount] =
      await Promise.all([
        this.sumCharges(CHARGE_STATUS.paid),
        this.sumCharges(CHARGE_STATUS.pending),
        this.sumExpenses(),
        this.memberModel.countDocuments().exec(),
      ]);

    return {
      balance: paidIncome - expenses,
      openDebts,
      paidIncome,
      expenses,
      membersCount,
    };
  }

  private async sumCharges(status: string): Promise<number> {
    const [result] = await this.chargeModel.aggregate<SumResult>([
      {
        $match: { status },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' },
        },
      },
    ]);

    return result?.total ?? 0;
  }

  private async sumExpenses(): Promise<number> {
    const [result] = await this.expenseModel.aggregate<SumResult>([
      {
        $group: {
          _id: null,
          total: { $sum: '$amount' },
        },
      },
    ]);

    return result?.total ?? 0;
  }
}