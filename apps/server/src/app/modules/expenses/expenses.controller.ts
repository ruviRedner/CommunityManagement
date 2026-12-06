import { ParseMongoIdPipe } from '../../common/pipes/parse-mongo-id.pipe';
import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { CreateExpenseDto } from './dto/create-expense.dto';
import { ExpensesService } from './expenses.service';
import { Expense } from './schemas/expense.schema';

@ApiTags('Expenses')
@Controller('expenses')
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a new expense',
  })
  @ApiCreatedResponse({
    description: 'The expense was created successfully',
    type: Expense,
  })
  create(@Body() createExpenseDto: CreateExpenseDto) {
    return this.expensesService.create(createExpenseDto);
  }

  @Get()
  @ApiOperation({
    summary: 'Get all expenses',
  })
  @ApiOkResponse({
    type: Expense,
    isArray: true,
  })
  findAll() {
    return this.expensesService.findAll();
  }

  @Delete(':id')
  remove(@Param('id', ParseMongoIdPipe) id: string) {
    return this.expensesService.remove(id);
  }
}
