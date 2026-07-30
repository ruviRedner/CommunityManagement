import { useQuery } from '@tanstack/react-query';

import { getCharges } from '../api/charges/charges.api';
import { QUERY_KEYS } from '../constants/query-keys.constants';

export const useCharges = () => {
  return useQuery({
    queryKey: QUERY_KEYS.charges.all,
    queryFn: getCharges,
  });
};
