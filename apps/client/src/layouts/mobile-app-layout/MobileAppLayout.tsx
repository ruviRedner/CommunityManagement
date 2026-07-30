import { Outlet } from 'react-router-dom';

import { BottomNavigation } from '../../components/bottom-navigation/BottomNavigation';
import styles from './MobileAppLayout.module.scss';

export const MobileAppLayout = () => {
  return (
    <div className={styles.layout}>
      <header className={styles.header}>
        <span className={styles.title}>קהילת בני היכלא חיפה</span>
      </header>

      <main className={styles.content}>
        <Outlet />
      </main>

      <div className={styles.navigation}>
        <BottomNavigation />
      </div>
    </div>
  );
};
