import { createBrowserRouter, Navigate } from 'react-router-dom';

import { APP_ROUTES } from '../constants/routes.constants';
import { DashboardPage } from '../pages/dashboards/DashboardPage';

export const appRouter = createBrowserRouter([
  {
    path: APP_ROUTES.dashboard,
    element: <DashboardPage />,
  },
  {
    path: '*',
    element: <Navigate to={APP_ROUTES.dashboard} replace />,
  },
]);