import { HttpException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import type { AuthSession } from '@community-management/shared-types';
import { readAuthConfig, AuthConfig } from './auth.config';
import { verifyPassword } from './password';

interface Session { csrfToken: string; expiresAt: number; }
interface Attempts { count: number; until: number; }
const HOUR = 60 * 60 * 1000;
const WINDOW = 15 * 60 * 1000;
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
@Injectable()
export class AuthService {
  readonly config: AuthConfig;
  private readonly sessions = new Map<string, Session>();
  private readonly attempts = new Map<string, Attempts>();
  private global: Attempts = { count: 0, until: 0 };
  private hashing = 0;
  constructor(config: ConfigService) {
    this.config = readAuthConfig(Object.fromEntries(['NODE_ENV', 'ADMIN_USERNAME', 'ADMIN_PASSWORD_HASH', 'APP_ORIGIN', 'AUTH_ALLOW_INSECURE_COOKIE'].map(key => [key, config.get(key)])));
  }
  now(): number { return Date.now(); }
  cookie(request: Pick<Request, 'headers'>): string | undefined {
    const header = request.headers.cookie;
    if (!header) return undefined;
    if (header.length > 8192) throw new UnauthorizedException();
    const values = header.split(';').map(part => part.trim()).filter(part => part.split('=')[0] === this.config.cookieName);
    if (values.length > 1) throw new UnauthorizedException();
    if (!values.length) return undefined;
    const token = values[0].slice(this.config.cookieName.length + 1);
    if (!values[0].startsWith(`${this.config.cookieName}=`) || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new UnauthorizedException();
    return token;
  }
  private prune(): void {
    const now = this.now();
    for (const [key, session] of this.sessions) if (session.expiresAt <= now) this.sessions.delete(key);
  }
  requireSession(request: Pick<Request, 'headers'>): Session {
    this.prune();
    const token = this.cookie(request);
    const session = token ? this.sessions.get(digest(token)) : undefined;
    if (!session) throw new UnauthorizedException();
    return session;
  }
  matchesCsrf(session: Session, supplied: unknown): boolean {
    if (typeof supplied !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(supplied)) return false;
    return timingSafeEqual(Buffer.from(supplied), Buffer.from(session.csrfToken));
  }
  private reserve(ip: string): void {
    const now = this.now();
    for (const [key, limit] of this.attempts) if (limit.until <= now) this.attempts.delete(key);
    if (this.global.until <= now) this.global = { count: 0, until: now + WINDOW };
    let limit = this.attempts.get(ip);
    if (!limit && this.attempts.size >= 1024) throw new HttpException('Request rejected', 429);
    if (!limit) { limit = { count: 0, until: now + WINDOW }; this.attempts.set(ip, limit); }
    if (limit.count >= 5 || this.global.count >= 30 || this.hashing >= 2) throw new HttpException('Request rejected', 429);
    limit.count++; this.global.count++; this.hashing++;
  }
  private setCookie(response: Response, token: string, expiresAt: number): void {
    response.cookie(this.config.cookieName, token, { httpOnly: true, secure: this.config.secure, sameSite: 'strict', path: '/', expires: new Date(expiresAt), maxAge: Math.max(0, expiresAt - this.now()) });
  }
  async login(username: string, password: string, request: Request, response: Response): Promise<AuthSession> {
    const oldToken = this.cookie(request);
    // Use the socket peer, never caller-controlled forwarding headers.
    this.reserve(request.socket.remoteAddress ?? 'unknown');
    let valid: boolean;
    try { valid = await verifyPassword(password, this.config.passwordHash); }
    finally { this.hashing--; }
    if (!valid || username !== this.config.username) throw new UnauthorizedException();
    this.prune();
    if (oldToken) this.sessions.delete(digest(oldToken));
    if (this.sessions.size >= 20) {
      const oldest = this.sessions.keys().next().value;
      if (oldest !== undefined) this.sessions.delete(oldest);
    }
    const token = randomBytes(32).toString('base64url');
    const session = { csrfToken: randomBytes(32).toString('base64url'), expiresAt: this.now() + HOUR };
    this.sessions.set(digest(token), session);
    this.setCookie(response, token, session.expiresAt);
    return this.describe(session);
  }
  describe(session: Session): AuthSession { return { username: this.config.username, csrfToken: session.csrfToken, expiresAt: new Date(session.expiresAt).toISOString() }; }
  logout(request: Request, response: Response): void {
    const token = this.cookie(request);
    if (token) this.sessions.delete(digest(token));
    response.clearCookie(this.config.cookieName, { httpOnly: true, secure: this.config.secure, sameSite: 'strict', path: '/' });
  }
}
