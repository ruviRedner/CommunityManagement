import type {
  CreateGuestInput,
  Guest,
} from '@community-management/shared-types';

import { axiosInstance } from '../axios-instance';

const GUESTS_ENDPOINT = '/guests';

export const getRecentGuests = async (): Promise<Guest[]> => {
  const response = await axiosInstance.get<Guest[]>(
    `${GUESTS_ENDPOINT}/recent`,
  );

  return response.data;
};

export const createGuest = async (
  guest: CreateGuestInput,
): Promise<Guest> => {
  const response = await axiosInstance.post<Guest>(
    GUESTS_ENDPOINT,
    guest,
  );

  return response.data;
};