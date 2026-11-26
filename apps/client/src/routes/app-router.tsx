import { useAuth } from '../providers/AuthProvider';
import { LoginPage } from '../pages/login/LoginPage';
import { createBrowserRouter, Navigate } from 'react-router-dom';

import { APP_ROUTES } from '../constants/routes.constants';
import { MobileAppLayout } from '../layouts/mobile-app-layout/MobileAppLayout';
import { ChargesPage } from '../pages/charges/ChargesPage';
import { DashboardPage } from '../pages/dashboards/DashboardPage';
import { HistoryPage } from '../pages/history/HistoryPage';
import { MembersPage } from '../pages/members/MembersPage';
import { ExpensesPage } from '../pages/expenses/ExpensesPage';

function ProtectedLayout() {
  const { state } = useAuth();
  return state === 'authenticated' ? <MobileAppLayout /> : <LoginPage />;
}

export const appRouter = createBrowserRouter([
  {
    element: <ProtectedLayout />,
    children: [
      {
        path: APP_ROUTES.dashboard,
        element: <DashboardPage />,
      },
      {
        path: APP_ROUTES.members,
        element: <MembersPage />,
      },
      {
        path: APP_ROUTES.charges,
        element: <ChargesPage />,
      },
      {
        path: APP_ROUTES.history,
        element: <HistoryPage />,
      },
      {
        path: APP_ROUTES.expenses,
        element: <ExpensesPage />,
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to={APP_ROUTES.dashboard} replace />,
  },
]);
