import { Form, Input, Radio, Select } from 'antd';

import styles from './ChargeFormDrawer.module.scss';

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
  guestsFailed: boolean;
}

export const PayerFields = ({
  payerOption,
  memberOptions,
  guestOptions,
  areMembersLoading,
  areGuestsLoading,
  guestsFailed,
}: PayerFieldsProps) => {
  return (
    <>
      <Form.Item
        label="סוג החייב"
        name="payerOption"
        rules={[{ required: true }]}
      >
        <Radio.Group
          className={styles.payerOptions}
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
            notFoundContent={
              areMembersLoading
                ? 'טוען חברים…'
                : memberOptions.length
                  ? 'לא נמצאו חברים תואמים'
                  : 'אין חברים לבחירה'
            }
            options={memberOptions}
            placeholder="בחר חבר"
            showSearch={{ optionFilterProp: 'label' }}
          />
        </Form.Item>
      )}

      {payerOption === CHARGE_PAYER_OPTION.existingGuest && (
        <Form.Item
          label="אורח אחרון"
          extra="אפשר לחפש לפי שם או טלפון בעד 20 האורחים האחרונים."
          name="guestId"
          rules={[{ required: true, message: 'יש לבחור אורח' }]}
        >
          <Select
            loading={areGuestsLoading}
            notFoundContent={
              guestsFailed
                ? 'לא ניתן לטעון אורחים'
                : areGuestsLoading
                  ? 'טוען אורחים'
                  : guestOptions.length
                    ? 'לא נמצאו אורחים תואמים'
                    : 'אין אורחים אחרונים'
            }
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
            rules={[
              { required: true, whitespace: true, message: 'יש להזין שם אורח' },
              { max: 100, message: 'שם האורח מוגבל ל־100 תווים' },
            ]}
          >
            <Input maxLength={100} />
          </Form.Item>

          <Form.Item
            label="טלפון"
            name="guestPhone"
            rules={[
              { required: true, message: 'יש להזין טלפון' },
              {
                pattern: /^0\d{1,2}-?\d{7}$/,
                max: 20,
                message: 'יש להזין מספר טלפון ישראלי תקין',
              },
            ]}
          >
            <Input
              dir="ltr"
              inputMode="tel"
              autoComplete="tel"
              maxLength={20}
            />
          </Form.Item>

          <Form.Item
            label="הערה"
            name="guestNote"
            rules={[
              { required: true, whitespace: true, message: 'יש להזין הערה' },
              { max: 300, message: 'ההערה מוגבלת ל־300 תווים' },
            ]}
          >
            <Input.TextArea maxLength={300} rows={2} />
          </Form.Item>
        </>
      )}
    </>
  );
};
