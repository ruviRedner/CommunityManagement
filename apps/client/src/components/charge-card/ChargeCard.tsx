import { CalendarOutlined } from '@ant-design/icons';
import { Button, Tag } from 'antd';

import {
  CHARGE_STATUS,
  ChargeStatus,
} from '../../constants/charge-status.constants';
import styles from './ChargeCard.module.scss';

interface ChargeCardProps {
  memberName: string;
  description: string;
  amount: string;
  date: string;
  status: ChargeStatus;
}

export const ChargeCard = ({
  memberName,
  description,
  amount,
  date,
  status,
}: ChargeCardProps) => {
  const isPaid = status === CHARGE_STATUS.paid;

  return (
    <article className={styles.card}>
      <div className={styles.header}>
        <strong className={styles.name}>{memberName}</strong>

        <Tag color={isPaid ? 'success' : 'warning'}>
          {isPaid ? 'שולם' : 'ממתין לתשלום'}
        </Tag>
      </div>

      <span className={styles.description}>{description}</span>

      <div className={styles.footer}>
        <div>
          <strong className={styles.amount}>{amount}</strong>

          <span className={styles.date}>
            <CalendarOutlined />
            {date}
          </span>
        </div>

        {!isPaid && <Button type="primary">סמן כשולם</Button>}
      </div>
    </article>
  );
};