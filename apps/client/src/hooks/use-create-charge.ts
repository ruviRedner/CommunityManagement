import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createCharge } from '../api/charges/charges.api';
import { QUERY_KEYS } from '../constants/query-keys.constants';

export const useCreateCharge = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createCharge,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.charges.all,
        }),
        queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.dashboard.summary,
        }),
      ]);
    },
  });
};