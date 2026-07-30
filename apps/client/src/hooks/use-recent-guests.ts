import { useQuery } from '@tanstack/react-query';

import { getRecentGuests } from '../api/guests/guests.api';
import { QUERY_KEYS } from '../constants/query-keys.constants';

export const useRecentGuests = () => {
  return useQuery({
    queryKey: QUERY_KEYS.guests.recent,
    queryFn: getRecentGuests,
  });
};
