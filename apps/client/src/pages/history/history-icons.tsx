import {
  CheckCircleOutlined,
  DollarOutlined,
  PlusOutlined,
  UserAddOutlined,
  UserOutlined,
} from '@ant-design/icons';

import type { HistoryAction } from '@community-management/shared-types';
import type { ReactNode } from 'react';
export const getHistoryIcon = (action: HistoryAction) => {
  const icons = {
    member_created: <UserAddOutlined />,
    guest_created: <UserOutlined />,
    charge_created: <PlusOutlined />,
    charge_paid: <CheckCircleOutlined />,
    expense_created: <DollarOutlined />,
  } satisfies Record<HistoryAction, ReactNode>;
  return icons[action];
};
