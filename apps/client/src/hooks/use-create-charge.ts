import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createCharge } from '../api/charges/charges.api';
import { QUERY_KEYS } from '../constants/query-keys.constants';
import { invalidateQueryKeys } from '../utils/invalidate-query-keys';

export const useCreateCharge = () => {
  const queryClient = useQueryClient();

  return useMutation({
    retry: false,
    mutationFn: createCharge,
    onSuccess: () => {
      // A refresh cannot turn an acknowledged creation into a failed mutation.
      void invalidateQueryKeys(queryClient, [
        QUERY_KEYS.charges.all,
        QUERY_KEYS.guests.all,
        QUERY_KEYS.dashboard.summary,
        QUERY_KEYS.history.all,
      ]).catch(() => undefined);
    },
  });
};
