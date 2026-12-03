import { useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { Alert, Button, Modal } from 'antd';
import { useQueryClient } from '@tanstack/react-query';
import type {
  Charge,
  ReminderAttemptResult,
  ReminderBlockReason,
  ReminderPreview,
} from '@community-management/shared-types';

import { previewReminder, sendReminder } from '../../api/whatsapp/whatsapp.api';
import { QUERY_KEYS } from '../../constants/query-keys.constants';
import { invalidateQueryKeys } from '../../utils/invalidate-query-keys';
import styles from './MemberChargesCard.module.scss';

const reasonLabels: Record<ReminderBlockReason, string> = {
  paid: 'החיוב כבר שולם',
  member_unavailable: 'פרטי החבר אינם זמינים',
  phone_missing: 'חסר מספר טלפון',
  phone_invalid: 'מספר הטלפון אינו תקין',
  consent_missing: 'אין הסכמה מתועדת לתזכורות',
  consent_revoked: 'ההסכמה לתזכורות בוטלה',
  ambiguous_charge: 'יש כמה חיובים עם אותו סכום ותאריך',
  charge_invalid: 'פרטי החיוב אינם תקינים',
  preview_changed: 'פרטי האישור השתנו. יש לפתוח תצוגה מקדימה חדשה',
  verification_unavailable: 'לא ניתן לאמת את פרטי השליחה',
  attempt_blocked: 'קיים ניסיון ששומר את החיוב חסום',
};

const resultLabels: Record<ReminderAttemptResult['state'], string> = {
  in_progress: 'התזכורת בעיבוד',
  accepted: 'הספק המדומה קיבל את התזכורת לעיבוד',
  rejected: 'הספק המדומה דחה את הבקשה. אפשר לאשר ניסיון חדש',
  unknown: 'תוצאת הפנייה לספק המדומה אינה ידועה. ניסיון נוסף חסום',
  cancelled_before_send: 'התזכורת בוטלה לפני הפנייה לספק המדומה',
};

export function ChargeReminderAction({ charge }: { charge: Charge }) {
  const queryClient = useQueryClient();
  const [preview, setPreview] = useState<
    ReminderPreview & { requestId: string }
  >();
  const confirming = useRef(false);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<string>();
  const availability = charge.whatsappReminder;
  const attempt = availability?.attempt;
  const blocked =
    attempt?.state === 'accepted' ||
    attempt?.state === 'unknown' ||
    attempt?.state === 'in_progress';
  const refresh = () =>
    invalidateQueryKeys(queryClient, [
      QUERY_KEYS.charges.all,
      QUERY_KEYS.dashboard.summary,
      QUERY_KEYS.history.all,
    ]);

  const showFailure = async (error: unknown) => {
    const reason = isAxiosError<{ reminderReason?: ReminderBlockReason }>(error)
      ? error.response?.data.reminderReason
      : undefined;
    setFeedback(
      reason
        ? reasonLabels[reason]
        : 'לא התקבל עדכון מהשרת. נתוני החיוב מתרעננים',
    );
    await refresh();
  };

  async function openPreview() {
    setLoading(true);
    setFeedback(undefined);
    try {
      const data = await previewReminder(charge._id);
      setPreview({ ...data, requestId: crypto.randomUUID() });
    } catch (error) {
      await showFailure(error);
    } finally {
      setLoading(false);
    }
  }

  async function confirm() {
    if (!preview || confirming.current) return;
    confirming.current = true;
    setSending(true);
    try {
      const outcome = await sendReminder(
        charge._id,
        preview.requestId,
        preview.version,
      );
      setFeedback(
        [
          resultLabels[outcome.state],
          outcome.reason && reasonLabels[outcome.reason],
        ]
          .filter(Boolean)
          .join(' · '),
      );
      setPreview(undefined);
      await refresh();
    } catch (error) {
      setPreview(undefined);
      await showFailure(error);
    } finally {
      confirming.current = false;
      setSending(false);
    }
  }

  return (
    <div className={styles.reminder}>
      {charge.status === 'pending' && availability && (
        <>
          <Button
            className={styles.reminderAction}
            disabled={Boolean(blocked || availability.reason)}
            loading={loading}
            onClick={() => void openPreview()}
          >
            שלח תזכורת בוואטסאפ
          </Button>
          {availability.reason && (
            <div>{reasonLabels[availability.reason]}</div>
          )}
        </>
      )}
      {(feedback || attempt) && (
        <div role="status">
          {feedback ?? (attempt && resultLabels[attempt.state])}
        </div>
      )}
      <Modal
        title="תזכורת בוואטסאפ · סימולציה מקומית"
        open={Boolean(preview)}
        okText="אשר שליחה מדומה"
        cancelText="ביטול"
        onOk={() => void confirm()}
        confirmLoading={sending}
        cancelButtonProps={{ disabled: sending }}
        closable={!sending}
        keyboard={!sending}
        mask={{ closable: !sending }}
        onCancel={() => setPreview(undefined)}
      >
        {preview && (
          <>
            <p>
              נמען: {preview.recipient} ·{' '}
              <bdi dir="ltr">{preview.maskedPhone}</bdi>
            </p>
            <p>
              חיוב: {preview.description} · <bdi>{preview.amount}</bdi> ·{' '}
              {preview.date}
            </p>
            <Alert
              type="info"
              title="תצוגה מקדימה של ההודעה"
              description={preview.message}
            />
          </>
        )}
      </Modal>
    </div>
  );
}
