import {
  HistoryOutlined,
  HomeOutlined,
  TeamOutlined,
  WalletOutlined,
} from '@ant-design/icons';
import { NavLink } from 'react-router-dom';

import { APP_ROUTES } from '../../constants/routes.constants';
import styles from './BottomNavigation.module.scss';
import { DollarOutlined } from '@ant-design/icons';
const NAVIGATION_ITEMS = [
  {
    label: 'בית',
    path: APP_ROUTES.dashboard,
    icon: <HomeOutlined />,
    end: true,
  },
  {
    label: 'חברים',
    path: APP_ROUTES.members,
    icon: <TeamOutlined />,
    end: false,
  },
  {
    label: 'חיובים',
    path: APP_ROUTES.charges,
    icon: <WalletOutlined />,
    end: false,
  },
  {
    label: 'הוצאות',
    path: APP_ROUTES.expenses,
    icon: <DollarOutlined />,
    end: false,
  },
  {
    label: 'היסטוריה',
    path: APP_ROUTES.history,
    icon: <HistoryOutlined />,
    end: false,
  },
] as const;

export const BottomNavigation = () => {
  return (
    <nav aria-label="ניווט ראשי" className={styles.navigation}>
      {NAVIGATION_ITEMS.map((item) => (
        <NavLink
          className={({ isActive }) =>
            `${styles.item} ${isActive ? styles.active : ''}`
          }
          end={item.end}
          key={item.path}
          to={item.path}
        >
          <span aria-hidden="true" className={styles.icon}>
            {item.icon}
          </span>
          <span className={styles.label}>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
};
