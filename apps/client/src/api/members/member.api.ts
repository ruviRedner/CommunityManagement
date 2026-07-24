import { axiosInstance } from '../axios-instance';
import { Member } from '@community-management/shared-types';

export const getMembers = async (): Promise<Member[]> => {
  const response = await axiosInstance.get<Member[]>('/members');

  return response.data;
};