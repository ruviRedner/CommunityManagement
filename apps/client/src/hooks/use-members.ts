import { useQuery } from '@tanstack/react-query';

import { getMembers } from '../api/members/member.api';
import { QUERY_KEYS } from '../constants/query-keys.constants';

export const useMembers = () => {
  return useQuery({
    queryKey: QUERY_KEYS.members.all,
    queryFn: getMembers,
  });
};
