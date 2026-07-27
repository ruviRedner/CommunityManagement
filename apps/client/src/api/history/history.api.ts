import type { HistoryRecord } from '@community-management/shared-types';

import { axiosInstance } from '../axios-instance';

const HISTORY_ENDPOINT = '/history';

export const getHistory = async (): Promise<HistoryRecord[]> => {
  const response =
    await axiosInstance.get<HistoryRecord[]>(HISTORY_ENDPOINT);

  return response.data;
};