import type { CreateMemberInput } from '@community-management/shared-types';
import { Button, Drawer, Form, Input, message } from 'antd';

import { useCreateMember } from '../../hooks/use-create-member';
import styles from './MemberFormDrawer.module.scss';
import { getApiErrorMessage } from '../../utils/get-api-error-message';
import { handleFormArrowNavigation } from '../../utils/form-arrow-navigation';

interface MemberFormDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MemberFormDrawer = ({
  isOpen,
  onClose,
}: MemberFormDrawerProps) => {
  const [form] = Form.useForm<CreateMemberInput>();
  const { mutateAsync, isPending } = useCreateMember();

  const handleSubmit = async (values: CreateMemberInput): Promise<void> => {
    try {
      await mutateAsync(values);

      message.success('החבר נוסף בהצלחה');
      form.resetFields();
      onClose();
    } catch (error) {
      message.error(getApiErrorMessage(error));
    }
  };

  return (
    <Drawer
      className={styles.drawer}
      destroyOnHidden
      open={isOpen}
      placement="bottom"
      title="הוספת חבר חדש"
      height="auto"
      onClose={onClose}
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        onKeyDown={handleFormArrowNavigation}
      >
        <Form.Item
          label="שם פרטי"
          name="firstName"
          rules={[{ required: true, message: 'יש להזין שם פרטי' }]}
        >
          <Input autoComplete="given-name" />
        </Form.Item>

        <Form.Item
          label="שם משפחה"
          name="lastName"
          rules={[{ required: true, message: 'יש להזין שם משפחה' }]}
        >
          <Input autoComplete="family-name" />
        </Form.Item>

        <Form.Item
          label="טלפון"
          name="phone"
          rules={[{ required: true, message: 'יש להזין מספר טלפון' }]}
        >
          <Input inputMode="tel" autoComplete="tel" />
        </Form.Item>

        <Form.Item label="הערות" name="notes">
          <Input.TextArea maxLength={500} rows={3} showCount />
        </Form.Item>

        <Button
          block
          htmlType="submit"
          loading={isPending}
          size="large"
          type="primary"
        >
          הוסף חבר
        </Button>
      </Form>
    </Drawer>
  );
};
