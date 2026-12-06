import { parsePasswordHash } from './password';

export interface AuthConfig { username: string; passwordHash: string; origin: string; secure: boolean; cookieName: string; }
export function readAuthConfig(env: Record<string, unknown>): AuthConfig {
  const mode = env.NODE_ENV;
  if (!['development', 'test', 'production'].includes(String(mode))) throw new Error('NODE_ENV must explicitly select development, test, or production.');
  const username = env.ADMIN_USERNAME;
  if (typeof username !== 'string' || !/^[A-Za-z0-9_.-]{1,64}$/.test(username)) throw new Error('ADMIN_USERNAME must be configured.');
  const passwordHash = env.ADMIN_PASSWORD_HASH;
  if (typeof passwordHash !== 'string') throw new Error('ADMIN_PASSWORD_HASH must be configured.');
  parsePasswordHash(passwordHash);
  let origin: URL;
  try {
    origin = new URL(String(env.APP_ORIGIN));
    if (!['http:', 'https:'].includes(origin.protocol) || origin.origin !== env.APP_ORIGIN || origin.username || origin.password) throw new Error();
  } catch { throw new Error('APP_ORIGIN must be an exact HTTP(S) origin.'); }
  if (env.AUTH_ALLOW_INSECURE_COOKIE !== undefined && !['true', 'false'].includes(String(env.AUTH_ALLOW_INSECURE_COOKIE))) throw new Error('Invalid cookie configuration.');
  const insecure = env.AUTH_ALLOW_INSECURE_COOKIE === 'true';
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname);
  if (insecure && (mode === 'production' || !loopback)) throw new Error('Insecure cookies require explicit loopback development or test configuration.');
  if (!insecure && origin.protocol !== 'https:') throw new Error('Secure sessions require an HTTPS application origin.');
  return { username, passwordHash, origin: origin.origin, secure: !insecure, cookieName: insecure ? 'community_session' : '__Host-community_session' };
}
export function validateAuthEnvironment(env: Record<string, unknown>): Record<string, unknown> {
  readAuthConfig(env);
  return env;
}
