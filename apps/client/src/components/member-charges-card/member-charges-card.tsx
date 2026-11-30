import { formatMoney } from '@community-management/shared-types';
import { DownOutlined } from '@ant-design/icons';
import type { Charge, PayerType } from '@community-management/shared-types';
import { Collapse, message, Tag } from 'antd';

import { usePayCharge } from '../../hooks/use-pay-charge';
import { ChargeRow } from './ChargeRow';
import styles from './MemberChargesCard.module.scss';
import { getApiErrorMessage } from '../../utils/get-api-error-message';

interface MemberChargesCardProps {
  payerName: string;
  payerType: PayerType;
  phone: string;
  note?: string;
  charges: Charge[];
  totalPendingAmount: number | null;
}

export const MemberChargesCard = ({
  payerName,
  payerType,
  phone,
  note,
  charges,
  totalPendingAmount,
}: MemberChargesCardProps) => {
  const { mutateAsync, isPending } = usePayCharge();
  const hasMultipleCharges = charges.length > 1;

  const handlePay = async (chargeId: string): Promise<void> => {
    try {
      await mutateAsync(chargeId);
      message.success('החיוב סומן כשולם');
    } catch (error) {
      message.error(getApiErrorMessage(error));
    }
  };

  const header = (
    <div className={styles.header}>
      <div className={styles.identity}>
        <div className={styles.nameRow}>
          <strong className={styles.name}>{payerName}</strong>

          {payerType === 'guest' && <Tag color="blue">אורח</Tag>}
        </div>

        <span className={styles.phone}>
          <bdi dir="ltr">{phone}</bdi>
        </span>
        {note && <span className={styles.note}>{note}</span>}
      </div>

      <div className={styles.summary}>
        <strong>
          <bdi>{formatMoney(totalPendingAmount)}</bdi>
        </strong>

        <span>
          {hasMultipleCharges ? `${charges.length} חיובים` : 'חיוב אחד'}
        </span>
      </div>
    </div>
  );

  if (!hasMultipleCharges) {
    return (
      <article className={styles.singleCard}>
        {header}

        <ChargeRow charge={charges[0]} isPaying={isPending} onPay={handlePay} />
      </article>
    );
  }

  return (
    <Collapse
      className={styles.collapse}
      expandIcon={({ isActive }) => (
        <DownOutlined rotate={isActive ? 180 : 0} />
      )}
      items={[
        {
          key: 'charges',
          label: header,
          children: (
            <div className={styles.list}>
              {charges.map((charge) => (
                <ChargeRow
                  charge={charge}
                  isPaying={isPending}
                  key={charge._id}
                  onPay={handlePay}
                />
              ))}
            </div>
          ),
        },
      ]}
    />
  );
};
