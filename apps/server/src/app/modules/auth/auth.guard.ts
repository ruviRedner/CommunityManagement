import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthService } from './auth.service';
export const PUBLIC_LOGIN = Symbol('public login handler');
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly auth: AuthService, private readonly reflector: Reflector) {}
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (this.reflector.get<boolean>(PUBLIC_LOGIN, context.getHandler())) {
      this.auth.cookie(request);
      if (request.headers.origin !== this.auth.config.origin || request.headers['x-requested-with'] !== 'CommunityManagement' || !/^application\/json(?:\s*;|$)/i.test(request.headers['content-type'] ?? '')) throw new ForbiddenException();
      return true;
    }
    const session = this.auth.requireSession(request);
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && (request.headers.origin !== this.auth.config.origin || !this.auth.matchesCsrf(session, request.headers['x-csrf-token']))) throw new ForbiddenException();
    return true;
  }
}
