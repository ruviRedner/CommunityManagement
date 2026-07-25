import type { CreateChargeInput } from '@community-management/shared-types';
import { Button, Drawer, Form, Input, InputNumber, Select, message } from 'antd';

import { useCreateCharge } from '../../hooks/use-create-charge';
import { useMembers } from '../../hooks/use-members';
import styles from './ChargeFormDrawer.module.scss';

interface ChargeFormDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ChargeFormDrawer = ({
  isOpen,
  onClose,
}: ChargeFormDrawerProps) => {
  const [form] = Form.useForm<CreateChargeInput>();
  const { data: members = [], isLoading: areMembersLoading } = useMembers();
  const { mutateAsync, isPending } = useCreateCharge();

  const handleSubmit = async (values: CreateChargeInput) => {
    await mutateAsync(values);

    message.success('החיוב נוסף בהצלחה');
    form.resetFields();
    onClose();
  };

  const memberOptions = members.map((member) => ({
    label: `${member.firstName} ${member.lastName}`,
    value: member._id,
  }));

  return (
    <Drawer
      className={styles.drawer}
      destroyOnHidden
      size="auto"
      open={isOpen}
      placement="bottom"
      title="הוספת חיוב חדש"
      onClose={onClose}
    >
      <Form form={form} layout="vertical" onFinish={handleSubmit}>
        <Form.Item
          label="חבר קהילה"
          name="memberId"
          rules={[{ required: true, message: 'יש לבחור חבר' }]}
        >
          <Select
            loading={areMembersLoading}
            options={memberOptions}
            placeholder="בחר חבר"
             showSearch={{
    optionFilterProp: 'label',
  }}
          />
        </Form.Item>

        <Form.Item
          label="סכום"
          name="amount"
          rules={[{ required: true, message: 'יש להזין סכום' }]}
        >
          <InputNumber
            className={styles.fullWidth}
            min={1}
            prefix="₪"
            inputMode="decimal"
          />
        </Form.Item>

        <Form.Item
          label="תיאור"
          name="description"
          rules={[{ required: true, message: 'יש להזין תיאור' }]}
        >
          <Input maxLength={200} placeholder="לדוגמה: עלייה לתורה" />
        </Form.Item>

        <Button
          block
          htmlType="submit"
          loading={isPending}
          size="large"
          type="primary"
        >
          הוסף חיוב
        </Button>
      </Form>
    </Drawer>
  );
};