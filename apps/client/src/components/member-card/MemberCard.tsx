import { PhoneOutlined, UserOutlined } from '@ant-design/icons';
import { Button } from 'antd';

import styles from './MemberCard.module.scss';

interface MemberCardProps {
  fullName: string;
  phone: string;
  openDebt: string;
}

export const MemberCard = ({
  fullName,
  phone,
  openDebt,
}: MemberCardProps) => {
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

        <span className={styles.debt}>חוב פתוח: {openDebt}</span>
      </div>

      <Button type="link">פרטים</Button>
    </article>
  );
};