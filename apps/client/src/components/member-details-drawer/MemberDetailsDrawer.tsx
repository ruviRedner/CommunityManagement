import type {
  Charge,
  Member,
} from '@community-management/shared-types';
import { Descriptions, Drawer, Empty, Tag } from 'antd';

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

  const openDebt = memberCharges.reduce(
    (total, charge) =>
      charge.status === 'pending' ? total + charge.amount : total,
    0,
  );

  return (
    <Drawer
      className={styles.drawer}
      open
      placement="bottom"
      title={`${member.firstName} ${member.lastName}`}
      onClose={onClose}
    >
      <Descriptions
        column={1}
        items={[
          {
            key: 'phone',
            label: 'טלפון',
            children: <a href={`tel:${member.phone}`}>{member.phone}</a>,
          },
          {
            key: 'notes',
            label: 'הערות',
            children: member.notes || 'אין הערות',
          },
          {
            key: 'debt',
            label: 'חוב פתוח',
            children: `₪${openDebt.toLocaleString('he-IL')}`,
          },
        ]}
      />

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
                  {new Date(charge.createdAt).toLocaleDateString('he-IL')}
                </span>
              </div>

              <div className={styles.amount}>
                <strong>₪{charge.amount}</strong>
                <Tag color={charge.status === 'paid' ? 'success' : 'warning'}>
                  {charge.status === 'paid' ? 'שולם' : 'פתוח'}
                </Tag>
              </div>
            </article>
          ))}
        </div>
      )}
    </Drawer>
  );
};