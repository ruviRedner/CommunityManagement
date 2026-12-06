import { useMutation, useQueryClient } from '@tanstack/react-query';

import { payCharge } from '../api/charges/charges.api';
import { QUERY_KEYS } from '../constants/query-keys.constants';
import { invalidateQueryKeys } from '../utils/invalidate-query-keys';

export const usePayCharge = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: payCharge,
    onSuccess: async () => {
      await invalidateQueryKeys(queryClient, [
        QUERY_KEYS.charges.all,
        QUERY_KEYS.dashboard.summary,
        QUERY_KEYS.history.all,
      ]);
    },
  });
};
