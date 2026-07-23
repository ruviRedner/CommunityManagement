import { Typography } from 'antd';

import styles from './App.module.scss';

const { Title, Text } = Typography;

export const App = () => {
  return (
    <main className={styles.container}>
      <Title level={1}>קהילת בני היכלא חיפה</Title>
      <Text>מערכת ניהול כספי הקהילה</Text>
    </main>
  );
};


