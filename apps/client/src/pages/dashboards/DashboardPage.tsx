import { Typography } from 'antd';

import styles from './DashboardPage.module.scss';

const { Title, Text } = Typography;

export const DashboardPage = () => {
  return (
    <section className={styles.container}>
      <Title level={2}>לוח בקרה</Title>
      <Text>ברוך הבא למערכת ניהול הקהילה</Text>
    </section>
  );
};