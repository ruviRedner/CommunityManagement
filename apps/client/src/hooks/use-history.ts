import { useInfiniteQuery } from '@tanstack/react-query';

import { getHistoryPage } from '../api/history/history.api';
import { QUERY_KEYS } from '../constants/query-keys.constants';

export const useHistory = () => {
  return useInfiniteQuery({
    queryKey: QUERY_KEYS.history.pages,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => getHistoryPage(pageParam, signal),
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
};
