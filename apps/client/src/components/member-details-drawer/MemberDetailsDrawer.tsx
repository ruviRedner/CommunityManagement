import {
  formatMoney,
  formatAmount,
  formatReminderDate,
  trySumAmounts,
} from '@community-management/shared-types';
import type { Charge, Member } from '@community-management/shared-types';
import { Descriptions, Empty, Tag } from 'antd';

import { MemberReminderSettings } from './MemberReminderSettings';
import { ResponsiveDrawer } from '../responsive-drawer/ResponsiveDrawer';
import styles from './MemberDetailsDrawer.module.scss';

interface MemberDetailsDrawerProps {
  member: Member | null;
  charges: Charge[];
  onClose: () => void;
}

export const MemberDetailsDrawer = ({
  member,
  charges,
  onClose,
}: MemberDetailsDrawerProps) => {
  if (!member) {
    return null;
  }

  const memberCharges = charges.filter(
    (charge) => charge.memberId?._id === member._id,
  );

  const openDebt = trySumAmounts(
    memberCharges
      .filter((charge) => charge.status === 'pending')
      .map((charge) => charge.amount),
  );

  return (
    <ResponsiveDrawer
      open
      title={`${member.firstName} ${member.lastName}`}
      onClose={onClose}
    >
      <Descriptions
        column={1}
        items={[
          {
            key: 'phone',
            label: 'טלפון',
            children: (
              <a href={`tel:${member.phone}`}>
                <bdi dir="ltr">{member.phone}</bdi>
              </a>
            ),
          },
          {
            key: 'notes',
            label: 'הערות',
            children: member.notes || 'אין הערות',
          },
          {
            key: 'debt',
            label: 'חוב פתוח',
            children: <bdi>{formatMoney(openDebt)}</bdi>,
          },
        ]}
      />

      {member.whatsappSimulationEnabled && <MemberReminderSettings key={member._id} memberId={member._id} />}

      <h3 className={styles.heading}>חיובים</h3>

      {memberCharges.length === 0 ? (
        <Empty description="אין חיובים לחבר זה" />
      ) : (
        <div className={styles.list}>
          {memberCharges.map((charge) => (
            <article className={styles.charge} key={charge._id}>
              <div>
                <strong>{charge.description}</strong>
                <span>
                  {formatReminderDate(charge.createdAt)}
                </span>
              </div>

              <div className={styles.amount}>
                <strong>
                  <bdi>{formatAmount(charge.amount)}</bdi>
                </strong>
                <Tag color={charge.status === 'paid' ? 'success' : 'warning'}>
                  {charge.status === 'paid' ? 'שולם' : 'פתוח'}
                </Tag>
              </div>
            </article>
          ))}
        </div>
      )}
    </ResponsiveDrawer>
  );
};
