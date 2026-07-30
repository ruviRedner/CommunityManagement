import { useQuery } from '@tanstack/react-query';

import { getDashboardSummary } from '../api/dashboard/dashboard.api';
import { QUERY_KEYS } from '../constants/query-keys.constants';

export const useDashboardSummary = () => {
  return useQuery({
    queryKey: QUERY_KEYS.dashboard.summary,
    queryFn: getDashboardSummary,
  });
};
