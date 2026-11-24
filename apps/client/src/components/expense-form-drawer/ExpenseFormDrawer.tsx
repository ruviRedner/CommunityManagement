import { isMoneyAmount, MONEY_INPUT_ERROR } from '@community-management/shared-types';
import type { CreateExpenseInput } from '@community-management/shared-types';
import {
  Button,
  DatePicker,
  Drawer,
  Form,
  Input,
  InputNumber,
  message,
} from 'antd';
import type { Dayjs } from 'dayjs';

import { useCreateExpense } from '../../hooks/use-create-expense';
import styles from './ExpenseFormDrawer.module.scss';
import { getApiErrorMessage } from '../../utils/get-api-error-message';
import { handleFormArrowNavigation } from '../../utils/form-arrow-navigation';
import dayjs from 'dayjs';

import { ReceiptScanner } from '../receipt-scanner/ReceiptScanner';
import type {
  ReceiptAnalysis,
} from '../../types/receipt-analysis';

interface ExpenseFormValues {
  title: string;
  amount: number;
  description: string;
  expenseDate: Dayjs;
}

interface ExpenseFormDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ExpenseFormDrawer = ({
  isOpen,
  onClose,
}: ExpenseFormDrawerProps) => {
  const [form] = Form.useForm<ExpenseFormValues>();
  const { mutateAsync, isPending } = useCreateExpense();
  const handleReceiptAnalysis = (
  analysis: ReceiptAnalysis,
): void => {
  form.setFieldsValue({
    title:
      analysis.merchantName ??
      analysis.rawText.split('\n')[0] ??
      undefined,

    amount: analysis.amount ?? undefined,

    expenseDate: analysis.expenseDate
      ? dayjs(analysis.expenseDate)
      : undefined,

    description: analysis.merchantName
      ? `רכישה מ-${analysis.merchantName}`
      : undefined,
  });
};
  const handleClose = () => {
    form.resetFields();
    onClose();
  };

  const handleSubmit = async (values: ExpenseFormValues): Promise<void> => {
    try {
      const expense: CreateExpenseInput = {
        title: values.title,
        amount: values.amount,
        description: values.description,
        expenseDate: values.expenseDate.format('YYYY-MM-DD'),
      };

      await mutateAsync(expense);

      message.success('ההוצאה נוספה בהצלחה');
      handleClose();
    } catch (error) {
      message.error(getApiErrorMessage(error));
    }
  };

  return (
    <Drawer
      className={styles.drawer}
      destroyOnHidden
      size="auto"
      open={isOpen}
      placement="bottom"
      title="הוספת הוצאה"
      onClose={handleClose}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        onKeyDown={handleFormArrowNavigation}
      >

        <ReceiptScanner
  onAnalysisComplete={handleReceiptAnalysis}
/>
        <Form.Item
          label="כותרת"
          name="title"
          rules={[{ required: true, message: 'יש להזין כותרת' }]}
        >
          <Input maxLength={100} placeholder="לדוגמה: קידוש שבת" />
        </Form.Item>

        <Form.Item
          label="סכום"
          name="amount"
          rules={[{ required: true, message: 'יש להזין סכום' }, { validator: (_rule, value: unknown) => isMoneyAmount(value) ? Promise.resolve() : Promise.reject(new Error(MONEY_INPUT_ERROR)) }]}
        >
          <InputNumber
            className={styles.fullWidth}
            inputMode="decimal"
            step={0.01}
            changeOnBlur={false}
            prefix="₪"
          />
        </Form.Item>

        <Form.Item
          label="תיאור"
          name="description"
          rules={[{ required: true, message: 'יש להזין תיאור' }]}
        >
          <Input.TextArea maxLength={300} rows={3} showCount />
        </Form.Item>

        <Form.Item
          label="תאריך ההוצאה"
          name="expenseDate"
          rules={[{ required: true, message: 'יש לבחור תאריך' }]}
        >
          <DatePicker
            className={styles.fullWidth}
            format="DD/MM/YYYY"
            inputReadOnly
          />
        </Form.Item>

        <Button
          block
          htmlType="submit"
          loading={isPending}
          size="large"
          type="primary"
        >
          הוסף הוצאה
        </Button>
      </Form>
    </Drawer>
  );
};
