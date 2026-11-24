import { formatMoney, MONEY_UNAVAILABLE } from '@community-management/shared-types';
import { PhoneOutlined, UserOutlined } from '@ant-design/icons';
import { Button } from 'antd';

import styles from './MemberCard.module.scss';

interface MemberCardProps {
  fullName: string;
  phone: string;
  openDebt: number | null;
  onDetails: () => void;
}

export const MemberCard = ({
  fullName,
  phone,
  openDebt,
  onDetails,
}: MemberCardProps) => {
  const hasOpenDebt = openDebt !== null && openDebt > 0;

  return (
    <article className={styles.card}>
      <div className={styles.avatar}>
        <UserOutlined />
      </div>

      <div className={styles.details}>
        <strong className={styles.name}>{fullName}</strong>

        <span className={styles.phone}>
          <PhoneOutlined />
          {phone}
        </span>

        <span className={hasOpenDebt ? styles.openDebt : styles.noDebt}>
          {openDebt === null ? MONEY_UNAVAILABLE : hasOpenDebt
            ? `חוב פתוח: ${formatMoney(openDebt)}`
            : 'אין חוב פתוח'}
        </span>
      </div>

      <Button type="link" onClick={onDetails}>
        פרטים
      </Button>
    </article>
  );
};
