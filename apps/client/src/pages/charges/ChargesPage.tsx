import { useState } from 'react';
import { PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Empty, Spin, Typography } from 'antd';

import { ChargeFormDrawer } from '../../components/charge-form-drawer/ChargeFormDrawer';
import { useCharges } from '../../hooks/use-charges';
import styles from './ChargesPage.module.scss';

import { MemberChargesCard } from '../../components/member-charges-card/member-charges-card';
import { groupChargesByPayer } from '../../utils/group-charges-by-payer';
const { Title, Text } = Typography;

export const ChargesPage = () => {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const { data: charges = [], isLoading, isError } = useCharges();

  const chargeGroups = groupChargesByPayer(charges);

  return (
    <section className={styles.container}>
      <div className={styles.header}>
        <div>
          <Title className={styles.title} level={2}>
            חיובים
          </Title>

          <Text type="secondary">ניהול חיובים ותשלומים</Text>
        </div>

        <Button
          aria-label="הוספת חיוב"
          icon={<PlusOutlined />}
          shape="circle"
          size="large"
          type="primary"
          onClick={() => setIsDrawerOpen(true)}
        />
      </div>

      {isLoading && <Spin size="large" />}

      {isError && (
        <Alert title="לא ניתן לטעון את החיובים" showIcon type="error" />
      )}

      {!isLoading && !isError && charges.length === 0 && (
        <Empty description="עדיין לא נוספו חיובים" />
      )}

      {!isLoading && !isError && chargeGroups.length > 0 && (
        <div className={styles.list}>
          {chargeGroups.map((group) => (
            <MemberChargesCard
              charges={group.charges}
              key={`${group.payerType}-${group.payerId}`}
              note={group.note}
              payerName={group.payerName}
              payerType={group.payerType}
              phone={group.phone}
              totalPendingAmount={group.totalPendingAmount}
            />
          ))}
        </div>
      )}

      <ChargeFormDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />
    </section>
  );
};
