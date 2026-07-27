import { useState } from 'react';
import { PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Empty, Spin, Typography } from 'antd';

import { ExpenseFormDrawer } from '../../components/expense-form-drawer/ExpenseFormDrawer';
import { useExpenses } from '../../hooks/use-expenses';
import styles from './ExpensesPage.module.scss';
import { ExpenseCard } from '../../components/expense-card/ExpenseCard';

const { Title, Text } = Typography;

export const ExpensesPage = () => {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const {
    data: expenses = [],
    isLoading,
    isError,
  } = useExpenses();

  return (
    <section className={styles.container}>
      <div className={styles.header}>
        <div>
          <Title className={styles.title} level={2}>
            הוצאות
          </Title>

          <Text type="secondary">ניהול הוצאות הקהילה</Text>
        </div>

        <Button
          aria-label="הוספת הוצאה"
          icon={<PlusOutlined />}
          shape="circle"
          size="large"
          type="primary"
          onClick={() => setIsDrawerOpen(true)}
        />
      </div>

      {isLoading && <Spin size="large" />}

      {isError && (
        <Alert
          title="לא ניתן לטעון את ההוצאות"
          showIcon
          type="error"
        />
      )}

      {!isLoading && !isError && expenses.length === 0 && (
        <Empty description="עדיין לא נוספו הוצאות" />
      )}

      {!isLoading && !isError && expenses.length > 0 && (
        <div className={styles.list}>
          {expenses.map((expense) => (
             <ExpenseCard
      expense={expense}
      key={expense._id}
    />
          ))}
        </div>
      )}

      <ExpenseFormDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />
    </section>
  );
};