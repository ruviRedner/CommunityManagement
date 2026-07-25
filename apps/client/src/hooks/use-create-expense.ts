import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createExpense } from '../api/expenses/expenses.api';
import { QUERY_KEYS } from '../constants/query-keys.constants';

export const useCreateExpense = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createExpense,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.expenses.all,
        }),
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.dashboard.summary,
        }),
      ]);
    },
  });
};