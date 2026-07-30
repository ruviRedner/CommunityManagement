import { useQuery } from '@tanstack/react-query';

import { getExpenses } from '../api/expenses/expenses.api';
import { QUERY_KEYS } from '../constants/query-keys.constants';

export const useExpenses = () => {
  return useQuery({
    queryKey: QUERY_KEYS.expenses.all,
    queryFn: getExpenses,
  });
};
