import type { DashboardSummary } from '@community-management/shared-types';

import { axiosInstance } from '../axios-instance';

const DASHBOARD_ENDPOINT = '/dashboard/summary';

export const getDashboardSummary =
  async (): Promise<DashboardSummary> => {
    const response =
      await axiosInstance.get<DashboardSummary>(DASHBOARD_ENDPOINT);

    return response.data;
  };