import { useId, type RefObject } from 'react';
import type { CreateMemberInput } from '@community-management/shared-types';
import { Button, Form, Input, message } from 'antd';

import { useCreateMember } from '../../hooks/use-create-member';
import { ResponsiveDrawer } from '../responsive-drawer/ResponsiveDrawer';
import { getApiErrorMessage } from '../../utils/get-api-error-message';

interface MemberFormDrawerProps {
  isOpen: boolean;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

export const MemberFormDrawer = ({
  isOpen,
  onClose,
  returnFocusRef,
}: MemberFormDrawerProps) => {
  const formId = useId();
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
    <ResponsiveDrawer
      returnFocusRef={returnFocusRef}
      destroyOnHidden
      open={isOpen}
      title="הוספת חבר חדש"
      footer={
        <Button
          block
          form={formId}
          htmlType="submit"
          loading={isPending}
          size="large"
          type="primary"
        >
          הוסף חבר
        </Button>
      }
      onClose={onClose}
    >
      <Form
        form={form}
        id={formId}
        layout="vertical"
        scrollToFirstError={{ focus: true }}
        onFinish={handleSubmit}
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
          <Input dir="ltr" inputMode="tel" autoComplete="tel" />
        </Form.Item>

        <Form.Item label="הערות" name="notes">
          <Input.TextArea maxLength={500} rows={3} showCount />
        </Form.Item>
      </Form>
    </ResponsiveDrawer>
  );
};
