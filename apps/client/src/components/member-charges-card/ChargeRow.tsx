import { formatAmount } from '@community-management/shared-types';
import type { Charge } from '@community-management/shared-types';
import { Button, Tag } from 'antd';

import { getWhatsAppReminderLink } from '../../utils/get-whatsapp-reminder-link';
import styles from './MemberChargesCard.module.scss';

interface ChargeRowProps {
  charge: Charge;
  isPaying: boolean;
  onPay: (chargeId: string) => void;
}

export const ChargeRow = ({ charge, isPaying, onPay }: ChargeRowProps) => {
  const isPaid = charge.status === 'paid';
  const reminderLink =
    charge.status === 'pending' && charge.payerType === 'member'
      ? getWhatsAppReminderLink(charge.memberId?.phone, charge.amount)
      : undefined;

  return (
    <div className={styles.charge}>
      <div className={styles.chargeDetails}>
        <strong>{charge.description}</strong>

        <span>{new Date(charge.createdAt).toLocaleDateString('he-IL')}</span>
      </div>

      <div className={styles.chargeActions}>
        <strong>
          <bdi>{formatAmount(charge.amount)}</bdi>
        </strong>

        <Tag color={isPaid ? 'success' : 'warning'}>
          {isPaid ? 'שולם' : 'פתוח'}
        </Tag>

        {!isPaid && (
          <Button
            loading={isPaying}
            className={styles.payAction}
            type="primary"
            onClick={() => onPay(charge._id)}
          >
            סמן כשולם
          </Button>
        )}

        {reminderLink && (
          <Button
            className={styles.reminderAction}
            href={reminderLink}
            target="_blank"
            rel="noopener noreferrer"
          >
            פתח תזכורת בוואטסאפ
          </Button>
        )}
      </div>
    </div>
  );
};
