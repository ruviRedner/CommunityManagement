import { Alert, Button, Empty, Typography } from 'antd';
import { useState } from 'react';

import { HistoryItem } from '../../components/history-item/HistoryItem';
import { useHistory } from '../../hooks/use-history';
import { getHistoryIcon } from './history-icons';

import { PageLoading } from '../../components/page-loading/PageLoading';
import page from '../../styles/Page.module.scss';
import styles from './HistoryPage.module.scss';

const { Title } = Typography;

const formatHistoryDate = (value: string | null | undefined): string => {
  if (!value) return 'תאריך לא זמין';
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? date.toLocaleString('he-IL')
    : 'תאריך לא זמין';
};

export const HistoryPage = () => {
  const [retryingOlder, setRetryingOlder] = useState(false);
  const {
    data,
    isLoading,
    isError,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useHistory();
  const history = data?.pages.flatMap(({ records }) => records) ?? [];
  const initialError = isError && !data;

  return (
    <section className={page.page}>
      <div className={page.header}>
        <Title className={page.title} level={1}>
          היסטוריה
        </Title>
      </div>

      {isLoading && <PageLoading label="טוען את ההיסטוריה…" />}

      {initialError && (
        <Alert
          title="לא ניתן לטעון את ההיסטוריה"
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

      {!isLoading && !initialError && history.length === 0 && (
        <Empty description="עדיין לא בוצעו פעולות" />
      )}

      {!isLoading && !initialError && history.length > 0 && (
        <div className={page.list}>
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

      {hasNextPage && (
        <div className={styles.pagination}>
          <Button
            disabled={isFetching}
            loading={isFetchingNextPage}
            onClick={() => {
              setRetryingOlder(isFetchNextPageError);
              void fetchNextPage({ cancelRefetch: false });
            }}
          >
            טען פעולות קודמות
          </Button>
          {(isFetchNextPageError || (isFetchingNextPage && retryingOlder)) && (
            <Alert
              role="alert"
              showIcon
              title="לא ניתן לטעון פעולות קודמות. אפשר לנסות שוב."
              type="error"
            />
          )}
        </div>
      )}
    </section>
  );
};
