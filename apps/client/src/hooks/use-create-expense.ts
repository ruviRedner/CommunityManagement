import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createExpense } from '../api/expenses/expenses.api';
import { QUERY_KEYS } from '../constants/query-keys.constants';
import { invalidateQueryKeys } from '../utils/invalidate-query-keys';

export const useCreateExpense = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createExpense,
    onSuccess: async () => {
      await invalidateQueryKeys(queryClient, [
        QUERY_KEYS.expenses.all,
        QUERY_KEYS.dashboard.summary,
        QUERY_KEYS.history.all,
      ]);
    },
  });
};
