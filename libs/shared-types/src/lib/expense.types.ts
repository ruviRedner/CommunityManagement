export interface Expense {
  _id: string;
  title: string;
  amount: number;
  description: string;
  expenseDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateExpenseInput {
  title: string;
  amount: number;
  description: string;
  expenseDate: string;
}
