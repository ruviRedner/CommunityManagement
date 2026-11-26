import { Alert, Empty, Spin, Typography } from 'antd';

import { HistoryItem } from '../../components/history-item/HistoryItem';
import { useHistory } from '../../hooks/use-history';
import { getHistoryIcon } from './history-icons';
import styles from './HistoryPage.module.scss';

const { Title, Text } = Typography;

const formatHistoryDate = (value: string | null | undefined): string => {
  if (!value) return 'תאריך לא זמין';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString('he-IL') : 'תאריך לא זמין';
};

export const HistoryPage = () => {
  const { data: history = [], isLoading, isError } = useHistory();

  return (
    <section className={styles.container}>
      <div className={styles.header}>
        <Title className={styles.title} level={2}>
          היסטוריה
        </Title>

        <Text type="secondary">עד 100 הפעולות האחרונות במערכת</Text>
      </div>

      {isLoading && <Spin size="large" />}

      {isError && (
        <Alert message="לא ניתן לטעון את ההיסטוריה" showIcon type="error" />
      )}

      {!isLoading && !isError && history.length === 0 && (
        <Empty description="עדיין לא בוצעו פעולות" />
      )}

      {!isLoading && !isError && history.length > 0 && (
        <div className={styles.list}>
          {history.map((record) => (
            <HistoryItem
              date={formatHistoryDate(record.createdAt)}
              description={record.description}
              icon={getHistoryIcon(record.action)}
              key={record._id}
              title={record.title}
            />
          ))}
        </div>
      )}
    </section>
  );
};
