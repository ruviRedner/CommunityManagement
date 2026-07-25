import { DownOutlined } from '@ant-design/icons';
import { Collapse, Tag, message, Button } from 'antd';

import type { Charge } from '@community-management/shared-types';

import { usePayCharge } from '../../hooks/use-pay-charge';
import styles from './MemberChargesCard.module.scss';

interface MemberChargesCardProps {
  memberName: string;
  phone: string;
  charges: Charge[];
  totalPendingAmount: number;
}

export const MemberChargesCard = ({
  memberName,
  phone,
  charges,
  totalPendingAmount,
}: MemberChargesCardProps) => {

  const { mutateAsync: payCharge, isPending } = usePayCharge();

const handlePayCharge = async (chargeId: string) => {
  await payCharge(chargeId);
  message.success('החיוב סומן כשולם');
};
  const items = [
    {
      key: 'charges',
      label: (
        <div className={styles.header}>
          <div>
            <strong className={styles.name}>{memberName}</strong>
            <span className={styles.phone}>{phone}</span>
          </div>

          <div className={styles.summary}>
            <strong>₪{totalPendingAmount}</strong>
            <span>{charges.length} חיובים</span>
          </div>
        </div>
      ),
      children: (
        <div className={styles.list}>
          {charges.map((charge) => (
            <div className={styles.charge} key={charge._id}>
              <div>
                <strong>{charge.description}</strong>
                <span>
                  {new Date(charge.createdAt).toLocaleDateString('he-IL')}
                </span>
              </div>

              <div className={styles.amount}>
                <strong>₪{charge.amount}</strong>
                <Tag color={charge.status === 'paid' ? 'success' : 'warning'}>
                  {charge.status === 'paid' ? 'שולם' : 'ממתין לתשלום'}
                </Tag>
                {charge.status === 'pending' && (
  <Button
    loading={isPending}
    size="small"
    type="primary"
    onClick={() => handlePayCharge(charge._id)}
  >
    סמן כשולם
  </Button>
)}
              </div>
            </div>
          ))}
        </div>
      ),
    },
  ];

  return (
    <Collapse
      className={styles.collapse}
      expandIcon={({ isActive }) => (
        <DownOutlined rotate={isActive ? 180 : 0} />
      )}
      items={items}
    />
  );
};