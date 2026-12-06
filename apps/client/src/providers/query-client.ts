import axios from 'axios';
import { QueryClient } from '@tanstack/react-query';

export const createQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failures, error) => !axios.isCancel(error) && !(axios.isAxiosError(error) && error.response?.status === 401) && failures < 1,
      refetchOnWindowFocus: false,
    },
    mutations: { retry: false },
  },
});
