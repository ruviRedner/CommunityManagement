import {
  BankOutlined,
  TeamOutlined,
  WalletOutlined,
  WarningOutlined,
} from '@ant-design/icons';

export const DASHBOARD_STATS = [
  {
    key: 'balance',
    title: 'יתרה בקופה',
    value: '₪3,250',
    icon: <BankOutlined />,
  },
  {
    key: 'debts',
    title: 'חובות פתוחים',
    value: '₪1,180',
    icon: <WarningOutlined />,
  },
  {
    key: 'income',
    title: 'הכנסות החודש',
    value: '₪820',
    icon: <WalletOutlined />,
  },
  {
    key: 'members',
    title: 'חברי קהילה',
    value: '24',
    icon: <TeamOutlined />,
  },
] as const;