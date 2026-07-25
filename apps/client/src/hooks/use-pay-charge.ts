import { useMutation, useQueryClient } from '@tanstack/react-query';

import { payCharge } from '../api/charges/charges.api';
import { QUERY_KEYS } from '../constants/query-keys.constants';

export const usePayCharge = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: payCharge,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.charges.all,
      });
    },
  });
};