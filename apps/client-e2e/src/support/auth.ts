import type { Route } from '@playwright/test';
/** HTTP mock only; application route protection remains enabled. */
export async function mockAuthenticatedSession(route: Route): Promise<boolean> {
  const request = route.request();
  const url = new URL(request.url());
  if (url.origin !== 'http://127.0.0.1:39999' || url.pathname !== '/api/auth/session' || request.method() !== 'GET') return false;
  await route.fulfill({ json: { username: 'synthetic-admin', csrfToken: 'synthetic-csrf', expiresAt: new Date(Date.now() + 3600000).toISOString() } });
  return true;
}
