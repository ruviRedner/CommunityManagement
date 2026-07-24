import { Typography } from 'antd';

import styles from './DashboardPage.module.scss';

const { Title, Text } = Typography;

export const DashboardPage = () => {
  return (
    <main className={styles.container}>
      <Title level={1}>לוח בקרה</Title>
      <Text>ברוך הבא למערכת ניהול הקהילה</Text>
    </main>
  );
};