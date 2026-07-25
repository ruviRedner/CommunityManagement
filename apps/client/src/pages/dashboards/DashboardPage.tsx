import {
  BankOutlined,
  TeamOutlined,
  WalletOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Alert, Spin, Typography } from 'antd';

import { DashboardStatCard } from '../../components/dashboard-stat-card/DashboardStatCard';
import { useDashboardSummary } from '../../hooks/use-dashboard-summary';
import styles from './DashboardPage.module.scss';

const { Title, Text } = Typography;

export const DashboardPage = () => {
  const { data, isLoading, isError } = useDashboardSummary();

  if (isLoading) {
    return <Spin size="large" />;
  }

  if (isError || !data) {
    return (
      <Alert
        message="לא ניתן לטעון את נתוני לוח הבקרה"
        showIcon
        type="error"
      />
    );
  }

  const stats = [
    {
      key: 'balance',
      title: 'יתרה בקופה',
      value: `₪${data.balance}`,
      icon: <BankOutlined />,
    },
    {
      key: 'debts',
      title: 'חובות פתוחים',
      value: `₪${data.openDebts}`,
      icon: <WarningOutlined />,
    },
    {
      key: 'income',
      title: 'הכנסות ששולמו',
      value: `₪${data.paidIncome}`,
      icon: <WalletOutlined />,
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
          <DashboardStatCard
            icon={stat.icon}
            key={stat.key}
            title={stat.title}
            value={stat.value}
          />
        ))}
      </div>
    </section>
  );
};