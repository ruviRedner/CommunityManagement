import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createMember } from '../api/members/member.api';
import { QUERY_KEYS } from '../constants/query-keys.constants';
import { invalidateQueryKeys } from '../utils/invalidate-query-keys';

export const useCreateMember = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createMember,
    onSuccess: async () => {
      await invalidateQueryKeys(queryClient, [
        QUERY_KEYS.members.all,
        QUERY_KEYS.dashboard.summary,
        QUERY_KEYS.history.all,
      ]);
    },
  });
};
