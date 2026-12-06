import { Button } from 'antd';
import { useAuth } from '../../providers/AuthProvider';
import { useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';

import { BottomNavigation } from '../../components/bottom-navigation/BottomNavigation';
import styles from './MobileAppLayout.module.scss';

export const MobileAppLayout = () => {
  const { signOut } = useAuth();
  const { pathname } = useLocation();
  const content = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    content.current?.scrollTo(0, 0);
  }, [pathname]);
  return (
    <div className={styles.layout}>
      <header className={styles.header}>
        <span className={styles.title}>קהילת בני היכלא חיפה</span>
        <Button
          className={styles.logout}
          onClick={() => {
            void signOut();
          }}
        >
          יציאה
        </Button>
      </header>

      <main className={styles.content} ref={content}>
        <div className={styles.workspace}>
          <Outlet />
        </div>
      </main>

      <div className={styles.navigation}>
        <BottomNavigation />
      </div>
    </div>
  );
};
