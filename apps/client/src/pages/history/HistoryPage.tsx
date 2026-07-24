import { Typography } from 'antd';

import { HistoryItem } from '../../components/history-item/HistoryItem';
import { HISTORY_ITEMS } from './history.data';
import styles from './HistoryPage.module.scss';

const { Title, Text } = Typography;

export const HistoryPage = () => {
  return (
    <section className={styles.container}>
      <div>
        <Title className={styles.title} level={2}>
          היסטוריה
        </Title>

        <Text type="secondary">כל הפעולות שבוצעו במערכת</Text>
      </div>

      <div className={styles.list}>
        {HISTORY_ITEMS.map((item) => (
          <HistoryItem key={item.id} {...item} />
        ))}
      </div>
    </section>
  );
};