import { useRef, useState } from 'react';
import { PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Empty, Typography } from 'antd';

import { ChargeFormDrawer } from '../../components/charge-form-drawer/ChargeFormDrawer';
import { useCharges } from '../../hooks/use-charges';

import { MemberChargesCard } from '../../components/member-charges-card/member-charges-card';
import { groupChargesByPayer } from '../../utils/group-charges-by-payer';
import { PageLoading } from '../../components/page-loading/PageLoading';
import page from '../../styles/Page.module.scss';

const { Title, Text } = Typography;

export const ChargesPage = () => {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);

  const { data: charges = [], isLoading, isError, refetch } = useCharges();

  const chargeGroups = groupChargesByPayer(charges);

  return (
    <section className={page.page}>
      <div className={page.header}>
        <div>
          <Title className={page.title} level={1}>
            חיובים
          </Title>

          <Text type="secondary">ניהול חיובים ותשלומים</Text>
        </div>

        <Button
          aria-label="הוספת חיוב"
          icon={<PlusOutlined />}
          size="large"
          className="page-primary-action"
          ref={addButton}
          type="primary"
          onClick={() => setIsDrawerOpen(true)}
        >
          הוספת חיוב
        </Button>
      </div>

      {isLoading && <PageLoading label="טוען את החיובים…" />}

      {isError && (
        <Alert
          title="לא ניתן לטעון את החיובים"
          showIcon
          type="error"
          action={
            <Button
              onClick={() => {
                void refetch();
              }}
            >
              נסה שוב
            </Button>
          }
        />
      )}

      {!isLoading && !isError && charges.length === 0 && (
        <Empty description="עדיין לא נוספו חיובים. אפשר להתחיל בכפתור הוספת חיוב." />
      )}

      {!isLoading && !isError && chargeGroups.length > 0 && (
        <div className={page.list}>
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
        returnFocusRef={addButton}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />
    </section>
  );
};
