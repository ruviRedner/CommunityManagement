import { formatMoney } from '@community-management/shared-types';
import {
  BankOutlined,
  DollarOutlined,
  TeamOutlined,
  WalletOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { Alert, Button, Typography } from 'antd';

import { DashboardStatCard } from '../../components/dashboard-stat-card/DashboardStatCard';
import { useDashboardSummary } from '../../hooks/use-dashboard-summary';
import styles from './dashboardPage.module.scss';

import { PageLoading } from '../../components/page-loading/PageLoading';
import page from '../../styles/Page.module.scss';

const { Title, Text } = Typography;

export const DashboardPage = () => {
  const { data, isLoading, isError, refetch } = useDashboardSummary();

  const stats = data
    ? ([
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
      ] as const)
    : [];

  return (
    <section className={page.page}>
      <div className={page.header}>
        <div>
          <Title className={page.title} level={1}>
            לוח בקרה
          </Title>

          <Text type="secondary">תמונת מצב של קופת הקהילה</Text>
        </div>
      </div>

      {isLoading && <PageLoading label="טוען את נתוני לוח הבקרה…" />}
      {!isLoading && (isError || !data) && (
        <Alert
          title="לא ניתן לטעון את נתוני לוח הבקרה"
          showIcon
          type="error"
          action={
            <Button
              onClick={() => {
                void refetch();
              }}
            >
              נסה שוב
            </Button>
          }
        />
      )}
      {!isLoading && !isError && data && (
        <div className={styles.grid}>
          {stats.map((stat) => (
            <div
              className={stat.key === 'balance' ? styles.balance : undefined}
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
      )}
    </section>
  );
};
