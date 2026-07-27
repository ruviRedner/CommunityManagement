import type {
  CreateExpenseInput,
  Expense,
} from '@community-management/shared-types';

import { axiosInstance } from '../axios-instance';

const EXPENSES_ENDPOINT = '/expenses';

export const getExpenses = async (): Promise<Expense[]> => {
  const response = await axiosInstance.get<Expense[]>(EXPENSES_ENDPOINT);

  return response.data;
};

export const createExpense = async (
  expense: CreateExpenseInput,
): Promise<Expense> => {
  const response = await axiosInstance.post<Expense>(
    EXPENSES_ENDPOINT,
    expense,
  );

  return response.data;
};

export const deleteExpense = async (
  expenseId: string,
): Promise<void> => {
  await axiosInstance.delete(`/expenses/${expenseId}`);
};