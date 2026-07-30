import { Form, Input, Radio, Select } from 'antd';

import {
  CHARGE_PAYER_OPTION,
  type ChargePayerOption,
} from '../../constants/charge-form.constants';

interface SelectOption {
  label: string;
  value: string;
}

interface PayerFieldsProps {
  payerOption: ChargePayerOption;
  memberOptions: SelectOption[];
  guestOptions: SelectOption[];
  areMembersLoading: boolean;
  areGuestsLoading: boolean;
}

export const PayerFields = ({
  payerOption,
  memberOptions,
  guestOptions,
  areMembersLoading,
  areGuestsLoading,
}: PayerFieldsProps) => {
  return (
    <>
      <Form.Item
        label="סוג החייב"
        name="payerOption"
        rules={[{ required: true }]}
      >
        <Radio.Group
          options={[
            { label: 'חבר קהילה', value: CHARGE_PAYER_OPTION.member },
            { label: 'אורח קיים', value: CHARGE_PAYER_OPTION.existingGuest },
            { label: 'אורח חדש', value: CHARGE_PAYER_OPTION.newGuest },
          ]}
        />
      </Form.Item>

      {payerOption === CHARGE_PAYER_OPTION.member && (
        <Form.Item
          label="חבר קהילה"
          name="memberId"
          rules={[{ required: true, message: 'יש לבחור חבר' }]}
        >
          <Select
            loading={areMembersLoading}
            options={memberOptions}
            placeholder="בחר חבר"
            showSearch={{ optionFilterProp: 'label' }}
          />
        </Form.Item>
      )}

      {payerOption === CHARGE_PAYER_OPTION.existingGuest && (
        <Form.Item
          label="אורח אחרון"
          name="guestId"
          rules={[{ required: true, message: 'יש לבחור אורח' }]}
        >
          <Select
            loading={areGuestsLoading}
            options={guestOptions}
            placeholder="בחר אורח"
            showSearch={{ optionFilterProp: 'label' }}
          />
        </Form.Item>
      )}

      {payerOption === CHARGE_PAYER_OPTION.newGuest && (
        <>
          <Form.Item
            label="שם האורח"
            name="guestName"
            rules={[{ required: true, message: 'יש להזין שם אורח' }]}
          >
            <Input maxLength={100} />
          </Form.Item>

          <Form.Item
            label="טלפון"
            name="guestPhone"
            rules={[{ required: true, message: 'יש להזין טלפון' }]}
          >
            <Input inputMode="tel" autoComplete="tel" />
          </Form.Item>

          <Form.Item
            label="הערה"
            name="guestNote"
            rules={[{ message: 'יש להזין הערה' }]}
          >
            <Input.TextArea maxLength={300} rows={2} />
          </Form.Item>
        </>
      )}
    </>
  );
};
