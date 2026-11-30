import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import axios from 'axios';
import {
  isMoneyAmount,
  MONEY_INPUT_ERROR,
} from '@community-management/shared-types';
import { Alert, Button, Form, Input, InputNumber, message } from 'antd';

import type {
  CreateChargeInput,
  Guest,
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
import { ResponsiveDrawer } from '../responsive-drawer/ResponsiveDrawer';
import styles from './ChargeFormDrawer.module.scss';
import { getApiErrorMessage } from '../../utils/get-api-error-message';

interface ChargeFormDrawerProps {
  isOpen: boolean;
  returnFocusRef: RefObject<HTMLElement | null>;
  onClose: () => void;
}

export const ChargeFormDrawer = ({
  isOpen,
  onClose,
  returnFocusRef,
}: ChargeFormDrawerProps) => {
  const formId = useId();
  const [form] = Form.useForm<ChargeFormValues>();
  const locked = useRef(false);
  const generation = useRef(0);
  const [isSubmitting, setSubmitting] = useState(false);
  const [acknowledgedGuest, setAcknowledgedGuest] = useState<Guest | null>(
    null,
  );
  const [submissionError, setSubmissionError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      locked.current = false;
      setSubmitting(false);
      setAcknowledgedGuest(null);
      setSubmissionError(null);
      form.resetFields();
    }
    // Closing, reopening or unmounting invalidates pending UI completions.
    return () => {
      generation.current += 1;
    };
  }, [isOpen, form]);

  const payerOption =
    Form.useWatch<ChargePayerOption>('payerOption', form) ??
    CHARGE_PAYER_OPTION.member;

  const { data: members = [], isLoading: areMembersLoading } = useMembers();
  const {
    data: guests = [],
    isLoading: areGuestsLoading,
    isError: guestsFailed,
    refetch: refreshGuests,
    isFetching: areGuestsFetching,
  } = useRecentGuests();

  const { mutateAsync: createGuest } = useCreateGuest();

  const { mutateAsync: createCharge } = useCreateCharge();

  const handleClose = () => {
    if (locked.current) return;
    generation.current += 1;
    setAcknowledgedGuest(null);
    setSubmissionError(null);
    form.resetFields();
    onClose();
  };

  const handleSubmit = async (values: ChargeFormValues): Promise<void> => {
    if (locked.current || !isOpen) return;
    locked.current = true;
    setSubmitting(true);
    setSubmissionError(null);
    const currentGeneration = generation.current;
    const isCurrent = () => generation.current === currentGeneration;
    let stage: 'guest' | 'charge' = 'charge';
    let guestAcknowledged =
      values.payerOption === CHARGE_PAYER_OPTION.existingGuest &&
      values.guestId === acknowledgedGuest?._id;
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
          stage = 'guest';
          const createdGuest = await createGuest({
            fullName: values.guestName ?? '',
            phone: values.guestPhone ?? '',
            note: values.guestNote ?? '',
          });

          // Never continue an abandoned form into a second POST.
          if (!isCurrent()) return;
          guestAcknowledged = true;
          setAcknowledgedGuest(createdGuest);
          form.setFieldsValue({
            payerOption: CHARGE_PAYER_OPTION.existingGuest,
            guestId: createdGuest._id,
            guestName: undefined,
            guestPhone: undefined,
            guestNote: undefined,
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

      stage = 'charge';
      await createCharge(chargeInput);
      if (!isCurrent()) return;

      locked.current = false;
      setSubmitting(false);
      message.success('החיוב נוסף בהצלחה');
      handleClose();
    } catch (error) {
      if (!isCurrent()) return;
      const status = axios.isAxiosError(error)
        ? error.response?.status
        : undefined;
      const rejected = status === 400 || status === 404;
      const retained =
        stage === 'charge' && guestAcknowledged
          ? 'האורח נשמר ונבחר בטופס. '
          : '';
      setSubmissionError(
        rejected
          ? `${retained}${stage === 'guest' ? 'פרטי האורח נדחו. ' : 'החיוב נדחה. '}${getApiErrorMessage(error)}`
          : `${retained}לא ניתן לוודא אם ${stage === 'guest' ? 'האורח נשמר' : 'החיוב נשמר'}. יש לבדוק את הרשימות לפני ניסיון נוסף כדי למנוע כפילות. רשימת האורחים מציגה רק את 20 האחרונים.`,
      );
    } finally {
      if (isCurrent()) {
        locked.current = false;
        setSubmitting(false);
      }
    }
  };

  const memberOptions = members.map((member) => ({
    label: `${member.firstName} ${member.lastName}`,
    value: member._id,
  }));

  const selectableGuests = acknowledgedGuest
    ? [
        acknowledgedGuest,
        ...guests.filter((guest) => guest._id !== acknowledgedGuest._id),
      ]
    : guests;
  const guestOptions = selectableGuests.map((guest) => ({
    label: `${guest.fullName} — ${guest.phone}`,
    value: guest._id,
  }));

  return (
    <ResponsiveDrawer
      returnFocusRef={returnFocusRef}
      destroyOnHidden
      closable={!isSubmitting}
      mask={{ closable: !isSubmitting }}
      keyboard={!isSubmitting}
      open={isOpen}
      title="הוספת חיוב חדש"
      footer={
        <Button
          block
          form={formId}
          htmlType="submit"
          aria-label="הוסף חיוב"
          loading={isSubmitting}
          disabled={isSubmitting}
          size="large"
          type="primary"
        >
          הוסף חיוב
        </Button>
      }
      onClose={handleClose}
    >
      {submissionError && (
        <Alert role="alert" title={submissionError} type="error" showIcon />
      )}
      {guestsFailed && payerOption === CHARGE_PAYER_OPTION.existingGuest && (
        <Alert
          role="alert"
          title="לא ניתן לטעון את האורחים האחרונים. אורח שכבר נשמר בטופס עדיין זמין."
          type="warning"
          showIcon
          action={
            <Button
              aria-label="נסה לטעון שוב"
              disabled={isSubmitting}
              loading={areGuestsFetching}
              onClick={() => {
                void refreshGuests();
              }}
            >
              נסה לטעון שוב
            </Button>
          }
        />
      )}
      <Form
        disabled={isSubmitting}
        form={form}
        initialValues={{
          payerOption: CHARGE_PAYER_OPTION.member,
        }}
        id={formId}
        layout="vertical"
        scrollToFirstError={{ focus: true }}
        onFinish={handleSubmit}
      >
        <PayerFields
          areGuestsLoading={areGuestsLoading}
          guestsFailed={guestsFailed}
          areMembersLoading={areMembersLoading}
          guestOptions={guestOptions}
          memberOptions={memberOptions}
          payerOption={payerOption}
        />

        <Form.Item
          label="סכום"
          name="amount"
          rules={[
            { required: true, message: 'יש להזין סכום' },
            {
              validator: (_rule, value: unknown) =>
                isMoneyAmount(value)
                  ? Promise.resolve()
                  : Promise.reject(new Error(MONEY_INPUT_ERROR)),
            },
          ]}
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
          rules={[
            { required: true, whitespace: true, message: 'יש להזין תיאור' },
            { max: 200, message: 'התיאור מוגבל ל־200 תווים' },
          ]}
        >
          <Input maxLength={200} placeholder="לדוגמה: עלייה לתורה" />
        </Form.Item>
      </Form>
    </ResponsiveDrawer>
  );
};
