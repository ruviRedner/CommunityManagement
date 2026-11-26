import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createGuest } from '../api/guests/guests.api';
import { QUERY_KEYS } from '../constants/query-keys.constants';
import { invalidateQueryKeys } from '../utils/invalidate-query-keys';

export const useCreateGuest = () => {
  const queryClient = useQueryClient();

  return useMutation({
    retry: false,
    mutationFn: createGuest,
    onSuccess: () => {
      // A refresh cannot turn an acknowledged creation into a failed mutation.
      void invalidateQueryKeys(queryClient, [
        QUERY_KEYS.guests.all,
        QUERY_KEYS.history.all,
      ]).catch(() => undefined);
    },
  });
};
