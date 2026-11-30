import { Spin } from 'antd';
import styles from './SplashPage.module.scss';
import logo from '../../assets/images/logo.png';
export const SplashPage = () => {
  return (
    <main className={styles.container} aria-label="היישום נטען" role="status">
      <img className={styles.logo} src={logo} alt="קהילת בני היכלא חיפה" />
      <Spin size="large" />
    </main>
  );
};
