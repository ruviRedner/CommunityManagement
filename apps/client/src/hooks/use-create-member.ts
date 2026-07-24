import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createMember } from '../api/members/member.api';
import { QUERY_KEYS } from '../constants/query-keys.constants';

export const useCreateMember = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createMember,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.members.all,
      });
    },
  });
};