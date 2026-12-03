import { useRef, useState } from 'react';
import { PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Empty, Typography } from 'antd';

import { MemberCard } from '../../components/member-card/MemberCard';
import { MemberFormDrawer } from '../../components/member-form-drawer/MemberFormDrawer';
import { useMembers } from '../../hooks/use-members';
import { useMemberOpenDebts } from '../../hooks/use-member-open-debts';
import { Member } from '@community-management/shared-types';
import { MemberDetailsDrawer } from '../../components/member-details-drawer/MemberDetailsDrawer';

import { PageLoading } from '../../components/page-loading/PageLoading';
import page from '../../styles/Page.module.scss';

const { Title, Text } = Typography;

export const MembersPage = () => {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const addButton = useRef<HTMLButtonElement>(null);
  const detailsButton = useRef<HTMLElement>(null);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const { data: members = [], isLoading, isError, refetch } = useMembers();

  const {
    charges,
    debtsByMember,
    isLoading: areDebtsLoading,
    isError: isDebtsError,
    refetch: refetchDebts,
  } = useMemberOpenDebts();

  const hasUnsupportedDebt = Array.from(debtsByMember.values()).some(
    (value) => value === null,
  );

  const isPageLoading = isLoading || areDebtsLoading;
  const isPageError = isError || isDebtsError;

  return (
    <section className={page.page}>
      <div className={page.header}>
        <div>
          <Title className={page.title} level={1}>
            חברי הקהילה
          </Title>

          {!isPageLoading && !isPageError && (
            <Text type="secondary">{members.length} חברים רשומים</Text>
          )}
        </div>

        <Button
          aria-label="הוספת חבר"
          icon={<PlusOutlined />}
          size="large"
          className="page-primary-action"
          ref={addButton}
          type="primary"
          onClick={() => setIsDrawerOpen(true)}
        >
          הוספת חבר
        </Button>
      </div>

      {!isPageLoading && !isPageError && hasUnsupportedDebt && (
        <Alert
          title="חלק מנתוני החוב אינם זמינים — נתונים כספיים לא נתמכים"
          showIcon
          type="error"
        />
      )}

      {isPageLoading && <PageLoading label="טוען את חברי הקהילה…" />}

      {isPageError && (
        <Alert
          title="לא ניתן לטעון את חברי הקהילה"
          showIcon
          type="error"
          action={
            <Button
              onClick={() => {
                if (isError) void refetch();
                if (isDebtsError) void refetchDebts();
              }}
            >
              נסה שוב
            </Button>
          }
        />
      )}

      {!isPageLoading && !isPageError && members.length === 0 && (
        <Empty description="עדיין לא נוספו חברים. אפשר להתחיל בכפתור הוספת חבר." />
      )}

      {!isPageLoading && !isPageError && members.length > 0 && (
        <div className={page.list}>
          {members.map((member) => (
            <MemberCard
              fullName={`${member.firstName} ${member.lastName}`}
              key={member._id}
              openDebt={
                debtsByMember.get(member._id) ??
                (debtsByMember.has(member._id) ? null : 0)
              }
              phone={member.phone}
              onDetails={(button) => {
                detailsButton.current = button;
                setSelectedMember(member);
              }}
            />
          ))}
        </div>
      )}

      <MemberFormDrawer
        returnFocusRef={addButton}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />
      <MemberDetailsDrawer
        charges={charges}
        member={members.find((member) => member._id === selectedMember?._id) ?? null}
        onClose={() => {
          setSelectedMember(null);
          requestAnimationFrame(() =>
            detailsButton.current?.focus({ preventScroll: true }),
          );
        }}
      />
    </section>
  );
};
