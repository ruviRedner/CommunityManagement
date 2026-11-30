import { useRef, useState } from 'react';
import { PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Empty, Typography } from 'antd';

import { ExpenseFormDrawer } from '../../components/expense-form-drawer/ExpenseFormDrawer';
import { useExpenses } from '../../hooks/use-expenses';
import { ExpenseCard } from '../../components/expense-card/ExpenseCard';

import { PageLoading } from '../../components/page-loading/PageLoading';
import page from '../../styles/Page.module.scss';

const { Title, Text } = Typography;

export const ExpensesPage = () => {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);

  const { data: expenses = [], isLoading, isError, refetch } = useExpenses();

  return (
    <section className={page.page}>
      <div className={page.header}>
        <div>
          <Title className={page.title} level={1}>
            הוצאות
          </Title>

          <Text type="secondary">ניהול הוצאות הקהילה</Text>
        </div>

        <Button
          aria-label="הוספת הוצאה"
          icon={<PlusOutlined />}
          size="large"
          className="page-primary-action"
          ref={addButton}
          type="primary"
          onClick={() => setIsDrawerOpen(true)}
        >
          הוספת הוצאה
        </Button>
      </div>

      {isLoading && <PageLoading label="טוען את ההוצאות…" />}

      {isError && (
        <Alert
          title="לא ניתן לטעון את ההוצאות"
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

      {!isLoading && !isError && expenses.length === 0 && (
        <Empty description="עדיין לא נוספו הוצאות. אפשר להתחיל בכפתור הוספת הוצאה." />
      )}

      {!isLoading && !isError && expenses.length > 0 && (
        <div className={page.list}>
          {expenses.map((expense) => (
            <ExpenseCard expense={expense} key={expense._id} />
          ))}
        </div>
      )}

      <ExpenseFormDrawer
        returnFocusRef={addButton}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />
    </section>
  );
};
