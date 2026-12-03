import {
  CheckCircleOutlined,
  DeleteOutlined,
  HistoryOutlined,
  DollarOutlined,
  PlusOutlined,
  UserAddOutlined,
  UserOutlined,
} from '@ant-design/icons';

import type { HistoryAction } from '@community-management/shared-types';
import type { ReactNode } from 'react';
export const getHistoryIcon = (action: string) => {
  const icons = {
    member_created: <UserAddOutlined />,
    guest_created: <UserOutlined />,
    charge_created: <PlusOutlined />,
    charge_paid: <CheckCircleOutlined />,
    charge_whatsapp_reminder: <HistoryOutlined />,
    member_whatsapp_settings: <UserOutlined />,
    expense_created: <DollarOutlined />,
    expense_deleted: <DeleteOutlined />,
  } satisfies Record<HistoryAction, ReactNode>;
  return Object.entries(icons).find(([knownAction]) => knownAction === action)?.[1] ?? <HistoryOutlined />;
};
