import { ReactNode } from 'react';

import styles from './DashboardStatCard.module.scss';

interface DashboardStatCardProps {
  title: string;
  value: string;
  icon: ReactNode;
}

export const DashboardStatCard = ({
  title,
  value,
  icon,
}: DashboardStatCardProps) => {
  return (
    <article className={styles.card}>
      <div className={styles.icon} aria-hidden="true">
        {icon}
      </div>

      <div className={styles.content}>
        <span className={styles.title}>{title}</span>
        <strong className={styles.value}>
          <bdi>{value}</bdi>
        </strong>
      </div>
    </article>
  );
};
