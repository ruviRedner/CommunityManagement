import { useEffect } from 'react';
import { Typography } from 'antd';
import { useNavigate } from 'react-router-dom';

import {
  APP_DESCRIPTION,
  APP_NAME,
  SPLASH_DURATION_MS,
} from '../../constants/app.constants';
import { APP_ROUTES } from '../../constants/routes.constants';
import styles from './SplashPage.module.scss';

const { Title, Text } = Typography;

export const SplashPage = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      navigate(APP_ROUTES.dashboard, { replace: true });
    }, SPLASH_DURATION_MS);

    return () => window.clearTimeout(timeoutId);
  }, [navigate]);

  return (
    <main className={styles.container}>
      <div className={styles.logo}>בה</div>

      <Title className={styles.title} level={1}>
        {APP_NAME}
      </Title>

      <Text className={styles.description}>{APP_DESCRIPTION}</Text>
    </main>
  );
};