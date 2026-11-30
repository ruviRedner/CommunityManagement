import { useId } from 'react';
import {
  formatMoney,
  MONEY_UNAVAILABLE,
} from '@community-management/shared-types';
import { PhoneOutlined, UserOutlined } from '@ant-design/icons';
import { Button } from 'antd';

import styles from './MemberCard.module.scss';

interface MemberCardProps {
  fullName: string;
  phone: string;
  openDebt: number | null;
  onDetails: (button: HTMLElement) => void;
}

export const MemberCard = ({
  fullName,
  phone,
  openDebt,
  onDetails,
}: MemberCardProps) => {
  const nameId = useId();
  const hasOpenDebt = openDebt !== null && openDebt > 0;

  return (
    <article className={styles.card}>
      <div className={styles.avatar} aria-hidden="true">
        <UserOutlined />
      </div>

      <div className={styles.details}>
        <strong className={styles.name} id={nameId}>
          {fullName}
        </strong>

        <span className={styles.phone}>
          <PhoneOutlined />
          <bdi dir="ltr">{phone}</bdi>
        </span>

        <span
          className={
            openDebt === null
              ? styles.unavailable
              : hasOpenDebt
                ? styles.openDebt
                : styles.noDebt
          }
        >
          {openDebt === null ? (
            MONEY_UNAVAILABLE
          ) : hasOpenDebt ? (
            <>
              חוב פתוח: <bdi>{formatMoney(openDebt)}</bdi>
            </>
          ) : (
            'אין חוב פתוח'
          )}
        </span>
      </div>

      <Button
        aria-describedby={nameId}
        className={styles.detailsAction}
        type="link"
        onClick={(event) => onDetails(event.currentTarget)}
      >
        פרטים
      </Button>
    </article>
  );
};
