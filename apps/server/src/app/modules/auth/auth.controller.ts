import { Body, Controller, Get, HttpCode, Post, Req, Res, SetMetadata } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { PUBLIC_LOGIN } from './auth.guard';
import { LoginDto } from './dto/login.dto';
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('login') @HttpCode(200) @SetMetadata(PUBLIC_LOGIN, true)
  login(@Body() input: LoginDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) { return this.auth.login(input.username, input.password, request, response); }
  @Get('session')
  session(@Req() request: Request) { return this.auth.describe(this.auth.requireSession(request)); }
  @Post('logout') @HttpCode(204)
  logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) { this.auth.logout(request, response); }
}
