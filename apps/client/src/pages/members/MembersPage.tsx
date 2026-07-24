import { PlusOutlined } from '@ant-design/icons';
import { Button, Typography } from 'antd';

import { MemberCard } from '../../components/member-card/MemberCard';
import { MEMBERS } from './members.data';
import styles from './MembersPage.module.scss';

const { Title, Text } = Typography;

export const MembersPage = () => {
  return (
    <section className={styles.container}>
      <div className={styles.header}>
        <div>
          <Title className={styles.title} level={2}>
            חברי הקהילה
          </Title>

          <Text type="secondary">{MEMBERS.length} חברים רשומים</Text>
        </div>

        <Button
          aria-label="הוספת חבר"
          icon={<PlusOutlined />}
          shape="circle"
          size="large"
          type="primary"
        />
      </div>

      <div className={styles.list}>
        {MEMBERS.map((member) => (
          <MemberCard
            fullName={member.fullName}
            key={member.id}
            openDebt={member.openDebt}
            phone={member.phone}
          />
        ))}
      </div>
    </section>
  );
};