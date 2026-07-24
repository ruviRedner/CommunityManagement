import { Typography } from 'antd';

import { DashboardStatCard } from '../../components/dashboard-stat-card/DashboardStatCard';
import { DASHBOARD_STATS } from './dashboard.data';
import styles from './DashboardPage.module.scss';

const { Title, Text } = Typography;

export const DashboardPage = () => {
  return (
    <section className={styles.container}>
      <div className={styles.heading}>
        <Title className={styles.title} level={2}>
          לוח בקרה
        </Title>

        <Text type="secondary">תמונת מצב של קופת הקהילה</Text>
      </div>

      <div className={styles.grid}>
        {DASHBOARD_STATS.map((stat) => (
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