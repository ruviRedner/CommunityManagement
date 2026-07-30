import { useQuery } from '@tanstack/react-query';

import { getHistory } from '../api/history/history.api';
import { QUERY_KEYS } from '../constants/query-keys.constants';

export const useHistory = () => {
  return useQuery({
    queryKey: QUERY_KEYS.history.all,
    queryFn: getHistory,
  });
};
