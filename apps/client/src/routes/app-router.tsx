import { createBrowserRouter } from 'react-router-dom';

import { APP_ROUTES } from '../constants/routes.constants';
import { DashboardPage } from '../pages/dashboards/DashboardPage';
import { SplashPage } from '../pages/splash/SplashPage';

export const appRouter = createBrowserRouter([
  {
    path: APP_ROUTES.splash,
    element: <SplashPage />,
  },
  {
    path: APP_ROUTES.dashboard,
    element: <DashboardPage />,
  },
]);