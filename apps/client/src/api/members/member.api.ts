import type {
  CreateMemberInput,
  Member,
} from '@community-management/shared-types';

import { axiosInstance } from '../axios-instance';

const MEMBERS_ENDPOINT = '/members';

export const getMembers = async (): Promise<Member[]> => {
  const response = await axiosInstance.get<Member[]>(MEMBERS_ENDPOINT);

  return response.data;
};

export const createMember = async (
  member: CreateMemberInput,
): Promise<Member> => {
  const response = await axiosInstance.post<Member>(
    MEMBERS_ENDPOINT,
    member,
  );

  return response.data;
};