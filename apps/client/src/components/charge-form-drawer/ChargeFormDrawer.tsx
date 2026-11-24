import { isMoneyAmount, MONEY_INPUT_ERROR } from '@community-management/shared-types';
import { Button, Drawer, Form, Input, InputNumber, message } from 'antd';

import type {
  CreateChargeInput,
  CreateGuestInput,
} from '@community-management/shared-types';

import {
  CHARGE_PAYER_OPTION,
  type ChargePayerOption,
} from '../../constants/charge-form.constants';
import { useCreateCharge } from '../../hooks/use-create-charge';
import { useCreateGuest } from '../../hooks/use-create-guest';
import { useMembers } from '../../hooks/use-members';
import { useRecentGuests } from '../../hooks/use-recent-guests';
import { PayerFields } from './PayerFields';
import type { ChargeFormValues } from './charge-form.types';
import styles from './ChargeFormDrawer.module.scss';
import { getApiErrorMessage } from '../../utils/get-api-error-message';
import { handleFormArrowNavigation } from '../../utils/form-arrow-navigation';

interface ChargeFormDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ChargeFormDrawer = ({
  isOpen,
  onClose,
}: ChargeFormDrawerProps) => {
  const [form] = Form.useForm<ChargeFormValues>();

  const payerOption =
    Form.useWatch<ChargePayerOption>('payerOption', form) ??
    CHARGE_PAYER_OPTION.member;

  const { data: members = [], isLoading: areMembersLoading } = useMembers();
  const { data: guests = [], isLoading: areGuestsLoading } = useRecentGuests();

  const { mutateAsync: createGuest, isPending: isCreatingGuest } =
    useCreateGuest();

  const { mutateAsync: createCharge, isPending: isCreatingCharge } =
    useCreateCharge();

  const handleClose = () => {
    form.resetFields();
    onClose();
  };

  const handleSubmit = async (values: ChargeFormValues): Promise<void> => {
    try {
      let chargeInput: CreateChargeInput;

      if (values.payerOption === CHARGE_PAYER_OPTION.member) {
        chargeInput = {
          payerType: 'member',
          memberId: values.memberId,
          amount: values.amount,
          description: values.description,
        };
      } else {
        let guestId = values.guestId;

        if (values.payerOption === CHARGE_PAYER_OPTION.newGuest) {
          const createdGuest = await createGuest({
            fullName: values.guestName!,
            phone: values.guestPhone!,
            note: values.guestNote!,
          });

          guestId = createdGuest._id;
        }

        chargeInput = {
          payerType: 'guest',
          guestId,
          amount: values.amount,
          description: values.description,
        };
      }

      await createCharge(chargeInput);

      message.success('החיוב נוסף בהצלחה');
      handleClose();
    } catch (error) {
      message.error(getApiErrorMessage(error));
    }
  };

  const memberOptions = members.map((member) => ({
    label: `${member.firstName} ${member.lastName}`,
    value: member._id,
  }));

  const guestOptions = guests.map((guest) => ({
    label: `${guest.fullName} — ${guest.phone}`,
    value: guest._id,
  }));

  const isSubmitting = isCreatingGuest || isCreatingCharge;

  return (
    <Drawer
      className={styles.drawer}
      destroyOnHidden
      size="auto"
      open={isOpen}
      placement="bottom"
      title="הוספת חיוב חדש"
      onClose={handleClose}
    >
      <Form
        form={form}
        initialValues={{
          payerOption: CHARGE_PAYER_OPTION.member,
        }}
        layout="vertical"
        onFinish={handleSubmit}
        onKeyDown={handleFormArrowNavigation}
      >
        <PayerFields
          areGuestsLoading={areGuestsLoading}
          areMembersLoading={areMembersLoading}
          guestOptions={guestOptions}
          memberOptions={memberOptions}
          payerOption={payerOption}
        />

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
          <Input maxLength={200} placeholder="לדוגמה: עלייה לתורה" />
        </Form.Item>

        <Button
          block
          htmlType="submit"
          loading={isSubmitting}
          size="large"
          type="primary"
        >
          הוסף חיוב
        </Button>
      </Form>
    </Drawer>
  );
};
