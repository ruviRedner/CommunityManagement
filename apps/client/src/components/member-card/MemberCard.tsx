import { PhoneOutlined, UserOutlined } from '@ant-design/icons';
import { Button } from 'antd';

import styles from './MemberCard.module.scss';

interface MemberCardProps {
  fullName: string;
  phone: string;
  openDebt: number;
  onDetails: () => void;
}

export const MemberCard = ({
  fullName,
  phone,
  openDebt,
  onDetails,
}: MemberCardProps) => {
  const hasOpenDebt = openDebt > 0;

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
          {hasOpenDebt
            ? `חוב פתוח: ₪${openDebt.toLocaleString('he-IL')}`
            : 'אין חוב פתוח'}
        </span>
      </div>

      <Button type="link" onClick={onDetails}>
        פרטים
      </Button>
    </article>
  );
};
