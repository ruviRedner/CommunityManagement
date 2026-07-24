import { useState } from 'react';
import { PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Empty, Spin, Typography } from 'antd';

import { MemberCard } from '../../components/member-card/MemberCard';
import { MemberFormDrawer } from '../../components/member-form-drawer/MemberFormDrawer';
import { useMembers } from '../../hooks/use-members';
import styles from './MembersPage.module.scss';

const { Title, Text } = Typography;

export const MembersPage = () => {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const {
    data: members = [],
    isLoading,
    isError,
  } = useMembers();

  return (
    <section className={styles.container}>
      <div className={styles.header}>
        <div>
          <Title className={styles.title} level={2}>
            חברי הקהילה
          </Title>

          <Text type="secondary">
            {members.length} חברים רשומים
          </Text>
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

      {isLoading && <Spin size="large" />}

      {isError && (
        <Alert
          message="לא ניתן לטעון את חברי הקהילה"
          showIcon
          type="error"
        />
      )}

      {!isLoading && !isError && members.length === 0 && (
        <Empty description="עדיין לא נוספו חברים" />
      )}

      {!isLoading && !isError && members.length > 0 && (
        <div className={styles.list}>
          {members.map((member) => (
            <MemberCard
              fullName={`${member.firstName} ${member.lastName}`}
              key={member._id}
              openDebt="₪0"
              phone={member.phone}
            />
          ))}
        </div>
      )}

      <MemberFormDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
      />
    </section>
  );
};