import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { CreateExpenseDto } from './dto/create-expense.dto';
import { Expense, ExpenseDocument } from './schemas/expense.schema';
import { HistoryService } from '../history/history.service';
import {
  HISTORY_ACTION,
  HISTORY_ENTITY_TYPE,
} from '../history/constants/history.constants';

@Injectable()
export class ExpensesService {
  constructor(
    @InjectModel(Expense.name)
    private readonly expenseModel: Model<ExpenseDocument>,
    private readonly historyService: HistoryService,
  ) {}

  async create(createExpenseDto: CreateExpenseDto): Promise<ExpenseDocument> {
    return this.expenseModel.db.transaction(async (session) => {
      const expense = new this.expenseModel({
        ...createExpenseDto,
        expenseDate: new Date(createExpenseDto.expenseDate),
      });

      const savedExpense = await expense.save({ session });

      await this.historyService.create({
        action: HISTORY_ACTION.expenseCreated,
        title: 'נוספה הוצאה',
        description: `נוספה הוצאה בסך ₪${savedExpense.amount} עבור ${savedExpense.title}`,
        entityType: HISTORY_ENTITY_TYPE.expense,
        entityId: String(savedExpense._id),
        metadata: {
          amount: savedExpense.amount,
          description: savedExpense.description,
          expenseDate: savedExpense.expenseDate,
        },
      }, session);

      return savedExpense;
    }, { readPreference: 'primary', readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, maxCommitTimeMS: 10000 });
  }

  async findAll(): Promise<ExpenseDocument[]> {
    return this.expenseModel
      .find()
      .sort({ expenseDate: -1, createdAt: -1 })
      .exec();
  }

  async remove(id: string): Promise<void> {
    return this.expenseModel.db.transaction(async (session) => {
      const expense = await this.expenseModel.findByIdAndDelete(id).session(session).exec();

      if (!expense) {
        throw new NotFoundException('ההוצאה לא נמצאה');
      }

      await this.historyService.create({
        action: HISTORY_ACTION.expenseDeleted,
        entityType: HISTORY_ENTITY_TYPE.expense,
        entityId: expense._id.toString(),
        title: 'הוצאה נמחקה',
        description: `${expense.title} — ₪${expense.amount}`,
        metadata: {
          amount: expense.amount,
          title: expense.title,
        },
      }, session);
    }, { readPreference: 'primary', readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }, maxCommitTimeMS: 10000 });
  }

}
