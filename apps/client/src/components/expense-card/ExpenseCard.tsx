import { DeleteOutlined } from '@ant-design/icons';
import type { Expense } from '@community-management/shared-types';
import { Button, message, Popconfirm } from 'antd';

import { useDeleteExpense } from '../../hooks/use-delete-expense';
import { getApiErrorMessage } from '../../utils/get-api-error-message';

import styles from './ExpenseCard.module.scss';

interface ExpenseCardProps {
  expense: Expense;
}

export const ExpenseCard = ({
  expense,
}: ExpenseCardProps) => {
  const {
    mutateAsync: deleteExpense,
    isPending,
  } = useDeleteExpense();

  const handleDelete = async (): Promise<void> => {
    try {
      await deleteExpense(expense._id);
      message.success('ההוצאה נמחקה בהצלחה');
    } catch (error) {
      message.error(getApiErrorMessage(error));
    }
  };

  return (
    <article className={styles.card}>
      <div className={styles.details}>
        <strong className={styles.title}>
          {expense.title}
        </strong>

        {expense.description && (
          <span className={styles.description}>
            {expense.description}
          </span>
        )}

        <span className={styles.date}>
          {new Date(
            expense.expenseDate,
          ).toLocaleDateString('he-IL')}
        </span>
      </div>

      <div className={styles.actions}>
        <strong className={styles.amount}>
          ₪{expense.amount.toLocaleString('he-IL')}
        </strong>

        <Popconfirm
          cancelText="ביטול"
          description={`האם למחוק את ההוצאה "${expense.title}"?`}
          okButtonProps={{ danger: true }}
          okText="מחק"
          title="מחיקת הוצאה"
          onConfirm={handleDelete}
        >
          <Button
            aria-label={`מחיקת ההוצאה ${expense.title}`}
            danger
            icon={<DeleteOutlined />}
            loading={isPending}
            type="text"
          />
        </Popconfirm>
      </div>
    </article>
  );
};