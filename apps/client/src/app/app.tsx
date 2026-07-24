import { RouterProvider } from 'react-router-dom';

import { appRouter } from '../routes/app-router';

export const App = () => {
  return <RouterProvider router={appRouter} />;
};