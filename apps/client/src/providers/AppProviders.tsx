import { PropsWithChildren } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ConfigProvider } from 'antd';
import heIL from 'antd/locale/he_IL';

import { queryClient } from './query-client';

export const AppProviders = ({ children }: PropsWithChildren) => {
  return (
    <QueryClientProvider client={queryClient}>
      <ConfigProvider
        direction="rtl"
        locale={heIL}
        theme={{
          token: {
            colorPrimary: '#123b66',
            borderRadius: 10,
            controlHeight: 44,
            fontSize: 16,
          },
        }}
      >
        {children}
      </ConfigProvider>
    </QueryClientProvider>
  );
};
