import { formatAmount, formatReminderDate } from '@community-management/shared-types';
import type { Charge } from '@community-management/shared-types';
import { Button, Tag } from 'antd';

import { ChargeReminderAction } from './ChargeReminderAction';
import styles from './MemberChargesCard.module.scss';

interface ChargeRowProps {
  charge: Charge;
  isPaying: boolean;
  onPay: (chargeId: string) => void;
}

export const ChargeRow = ({ charge, isPaying, onPay }: ChargeRowProps) => {
  const isPaid = charge.status === 'paid';

  return (
    <div className={styles.charge}>
      <div className={styles.chargeDetails}>
        <strong>{charge.description}</strong>

        <span>{formatReminderDate(charge.createdAt)}</span>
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
      </div>
      {charge.payerType === 'member' && <ChargeReminderAction charge={charge} />}
    </div>
  );
};
