import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { CreateExpenseDto } from './dto/create-expense.dto';
import { Expense, ExpenseDocument } from './schemas/expense.schema';

@Injectable()
export class ExpensesService {
  constructor(
    @InjectModel(Expense.name)
    private readonly expenseModel: Model<ExpenseDocument>,
  ) {}

  async create(
    createExpenseDto: CreateExpenseDto,
  ): Promise<ExpenseDocument> {
    const expense = new this.expenseModel({
      ...createExpenseDto,
      expenseDate: new Date(createExpenseDto.expenseDate),
    });

    return expense.save();
  }

  async findAll(): Promise<ExpenseDocument[]> {
    return this.expenseModel
      .find()
      .sort({ expenseDate: -1, createdAt: -1 })
      .exec();
  }
}