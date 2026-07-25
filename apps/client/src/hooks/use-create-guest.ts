import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createGuest } from '../api/guests/guests.api';
import { QUERY_KEYS } from '../constants/query-keys.constants';

export const useCreateGuest = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createGuest,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.guests.all,
      });
    },
  });
};