import { Typography } from 'antd';

import {
  APP_DESCRIPTION,
  APP_NAME,
} from '../../constants/app.constant';
import styles from './SplashPage.module.scss';

const { Title, Text } = Typography;

export const SplashPage = () => {
  return (
    <main className={styles.container}>
      <div className={styles.logo}>בה</div>

      <Title className={styles.title} level={1}>
        {APP_NAME}
      </Title>

      <Text className={styles.description}>
        {APP_DESCRIPTION}
      </Text>
    </main>
  );
};