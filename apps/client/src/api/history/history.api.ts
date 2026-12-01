import type {
  HistoryPage,
  HistoryRecord,
} from '@community-management/shared-types';

import { axiosInstance } from '../axios-instance';

const HISTORY_ENDPOINT = '/history';

export const getHistory = async (): Promise<HistoryRecord[]> => {
  const response = await axiosInstance.get<HistoryRecord[]>(HISTORY_ENDPOINT);

  return response.data;
};

export const getHistoryPage = async (
  cursor?: string,
  signal?: AbortSignal,
): Promise<HistoryPage> => {
  const response = await axiosInstance.get<HistoryPage>(
    `${HISTORY_ENDPOINT}/page`,
    {
      params: { cursor },
      signal,
    },
  );

  return response.data;
};
