import { formatMoney } from '@community-management/shared-types';
import {
  BankOutlined,
  DollarOutlined,
  TeamOutlined,
  WalletOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Alert, Spin, Typography } from 'antd';

import { DashboardStatCard } from '../../components/dashboard-stat-card/DashboardStatCard';
import { useDashboardSummary } from '../../hooks/use-dashboard-summary';
import styles from './dashboardPage.module.scss';

const { Title, Text } = Typography;

export const DashboardPage = () => {
  const { data, isLoading, isError } = useDashboardSummary();

  if (isLoading) {
    return (
      <div className={styles.loader}>
        <Spin size="large" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Alert title="לא ניתן לטעון את נתוני לוח הבקרה" showIcon type="error" />
    );
  }

  const stats = [
    {
      key: 'balance',
      title: 'יתרה בקופה',
      value: formatMoney(data.balance),
      icon: <BankOutlined />,
    },
    {
      key: 'debts',
      title: 'חובות פתוחים',
      value: formatMoney(data.openDebts),
      icon: <WarningOutlined />,
    },
    {
      key: 'income',
      title: 'הכנסות ששולמו',
      value: formatMoney(data.paidIncome),
      icon: <WalletOutlined />,
    },
    {
      key: 'expenses',
      title: 'סה״כ הוצאות',
      value: formatMoney(data.expenses),
      icon: <DollarOutlined />,
    },
    {
      key: 'members',
      title: 'חברי קהילה',
      value: String(data.membersCount),
      icon: <TeamOutlined />,
    },
  ] as const;

  return (
    <section className={styles.container}>
      <div className={styles.heading}>
        <Title className={styles.title} level={2}>
          לוח בקרה
        </Title>

        <Text type="secondary">תמונת מצב של קופת הקהילה</Text>
      </div>

      <div className={styles.grid}>
        {stats.map((stat) => (
          <div
            className={
              stat.key === 'members' ? styles.fullWidthCard : undefined
            }
            key={stat.key}
          >
            <DashboardStatCard
              icon={stat.icon}
              title={stat.title}
              value={stat.value}
            />
          </div>
        ))}
      </div>
    </section>
  );
};
