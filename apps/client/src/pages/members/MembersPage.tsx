import { useState } from 'react';
import { PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Empty, Spin, Typography } from 'antd';

import { MemberCard } from '../../components/member-card/MemberCard';
import { MemberFormDrawer } from '../../components/member-form-drawer/MemberFormDrawer';
import { useMembers } from '../../hooks/use-members';
import styles from './MembersPage.module.scss';
import { useMemberOpenDebts } from '../../hooks/use-member-open-debts';
import { Member } from '@community-management/shared-types';
import { MemberDetailsDrawer } from '../../components/member-details-drawer/MemberDetailsDrawer';

const { Title, Text } = Typography;

export const MembersPage = () => {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const { data: members = [], isLoading, isError } = useMembers();

  const {
    charges,
    debtsByMember,
    isLoading: areDebtsLoading,
    isError: isDebtsError,
  } = useMemberOpenDebts();

  const hasUnsupportedDebt = Array.from(debtsByMember.values()).some((value) => value === null);

  const isPageLoading = isLoading || areDebtsLoading;
  const isPageError = isError || isDebtsError;

  return (
    <section className={styles.container}>
      <div className={styles.header}>
        <div>
          <Title className={styles.title} level={2}>
            חברי הקהילה
          </Title>

          <Text type="secondary">{members.length} חברים רשומים</Text>
        </div>

        <Button
          aria-label="הוספת חבר"
          icon={<PlusOutlined />}
          shape="circle"
          size="large"
          type="primary"
          onClick={() => setIsDrawerOpen(true)}
        />
      </div>

      {hasUnsupportedDebt && <Alert title="חלק מנתוני החוב אינם זמינים — נתונים כספיים לא נתמכים" showIcon type="error" />}

      {isPageLoading && <Spin size="large" />}

      {isPageError && (
        <Alert title="לא ניתן לטעון את חברי הקהילה" showIcon type="error" />
      )}

      {!isPageLoading && !isPageError && members.length === 0 && (
        <Empty description="עדיין לא נוספו חברים" />
      )}

      {!isPageLoading && !isPageError && members.length > 0 && (
        <div className={styles.list}>
          {members.map((member) => (
            <MemberCard
              fullName={`${member.firstName} ${member.lastName}`}
              key={member._id}
              openDebt={debtsByMember.get(member._id) ?? (debtsByMember.has(member._id) ? null : 0)}
              phone={member.phone}
              onDetails={() => setSelectedMember(member)}
            />
          ))}
        </div>
      )}

      <MemberFormDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />
      <MemberDetailsDrawer
        charges={charges}
        member={selectedMember}
        onClose={() => setSelectedMember(null)}
      />
    </section>
  );
};
