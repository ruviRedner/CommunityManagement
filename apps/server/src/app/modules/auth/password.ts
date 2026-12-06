import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const PREFIX = 'scrypt$32768$8$3';
export function parsePasswordHash(encoded: string): { salt: Buffer; key: Buffer } {
  const parts = typeof encoded === 'string' ? encoded.split('$') : [];
  if (parts.length !== 6 || parts.slice(0, 4).join('$') !== PREFIX) throw new Error('Invalid administrator password hash configuration.');
  const salt = Buffer.from(parts[4], 'base64url');
  const key = Buffer.from(parts[5], 'base64url');
  if (salt.length !== 16 || key.length !== 32 || salt.toString('base64url') !== parts[4] || key.toString('base64url') !== parts[5]) throw new Error('Invalid administrator password hash configuration.');
  return { salt, key };
}
function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => scrypt(password, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (error, key) => error ? reject(new Error('Password verification unavailable.')) : resolve(key)));
}
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `${PREFIX}$${salt.toString('base64url')}$${key.toString('base64url')}`;
}
export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const { salt, key } = parsePasswordHash(encoded);
  return timingSafeEqual(await derive(password, salt), key);
}
