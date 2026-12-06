import { useEffect, useState } from 'react';
import { RouterProvider } from 'react-router-dom';

import { SPLASH_DURATION_MS } from '../constants/app.constants';
import { SplashPage } from '../pages/splash/SplashPage';
import { appRouter } from '../routes/app-router';

export const App = () => {
  const [isSplashVisible, setIsSplashVisible] = useState(true);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setIsSplashVisible(false);
    }, SPLASH_DURATION_MS);

    return () => window.clearTimeout(timeoutId);
  }, []);

  if (isSplashVisible) {
    return <SplashPage />;
  }

  return <RouterProvider router={appRouter} />;
};
