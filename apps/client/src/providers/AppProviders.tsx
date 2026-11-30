import { PropsWithChildren } from 'react';
import { ConfigProvider } from 'antd';
import heIL from 'antd/locale/he_IL';

import { AuthProvider } from './AuthProvider';

export const AppProviders = ({ children }: PropsWithChildren) => {
  return (
    <AuthProvider>
      <ConfigProvider
        direction="rtl"
        locale={heIL}
        theme={{
          token: {
            colorPrimary: '#123b66',
            colorTextSecondary: '#586477',
            borderRadius: 10,
            controlHeight: 44,
            fontSize: 16,
          },
        }}
      >
        {children}
      </ConfigProvider>
    </AuthProvider>
  );
};
