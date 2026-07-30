import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app/app';
import { APP_ROUTES } from './constants/routes.constants';
import { AppProviders } from './providers/AppProviders';
import './styles/_global.scss';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element was not found');
}

if (window.location.pathname !== APP_ROUTES.dashboard) {
  window.location.replace(APP_ROUTES.dashboard);
} else {
  createRoot(rootElement).render(
    <StrictMode>
      <AppProviders>
        <App />
      </AppProviders>
    </StrictMode>,
  );
}
