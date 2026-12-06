import { ReactNode } from 'react';

import styles from './HistoryItem.module.scss';

interface HistoryItemProps {
  title: string;
  description: string;
  date: string;
  icon: ReactNode;
}

export const HistoryItem = ({
  title,
  description,
  date,
  icon,
}: HistoryItemProps) => {
  return (
    <article className={styles.item}>
      <div className={styles.icon}>
        {icon}
      </div>

      <div className={styles.content}>
        <strong className={styles.title}>{title}</strong>
        <span className={styles.description}>{description}</span>
        <time className={styles.date}>
          <bdi>{date}</bdi>
        </time>
      </div>
    </article>
  );
};
