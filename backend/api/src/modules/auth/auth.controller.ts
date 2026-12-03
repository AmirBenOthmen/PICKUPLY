import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  changePasswordSchema,
  type ChangePasswordInput,
  forgotPasswordSchema,
  type ForgotPasswordInput,
  loginSchema,
  type LoginInput,
  refreshSchema,
  type RefreshInput,
  registerSchema,
  type RegisterInput,
  resetPasswordSchema,
  type ResetPasswordInput,
} from '@pickuply/validation';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser, Public } from '../../common/auth/decorators.js';
import { Client } from '../../common/http/client-info.js';
import { ApiZodBody } from '../../common/http/openapi.js';
import { ZodPipe } from '../../common/http/zod.pipe.js';
import { AuthService, type ClientInfo } from './auth.service.js';

/** Brute-force protection: 10 attempts per minute per IP on credential endpoints. */
const STRICT = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Throttle(STRICT)
  @Post('register')
  @ApiZodBody(registerSchema)
  register(@Body(new ZodPipe(registerSchema)) body: RegisterInput, @Client() client: ClientInfo) {
    return this.auth.register(body, client);
  }

  @Public()
  @Throttle(STRICT)
  @Post('login')
  @HttpCode(200)
  @ApiZodBody(loginSchema)
  login(@Body(new ZodPipe(loginSchema)) body: LoginInput, @Client() client: ClientInfo) {
    return this.auth.login(body, client);
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ApiZodBody(refreshSchema)
  refresh(@Body(new ZodPipe(refreshSchema)) body: RefreshInput, @Client() client: ClientInfo) {
    return this.auth.refresh(body.refreshToken, client);
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  @ApiZodBody(refreshSchema)
  async logout(@Body(new ZodPipe(refreshSchema)) body: RefreshInput) {
    await this.auth.logout(body.refreshToken);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('password/forgot')
  @HttpCode(202)
  @ApiZodBody(forgotPasswordSchema)
  async forgot(
    @Body(new ZodPipe(forgotPasswordSchema)) body: ForgotPasswordInput,
    @Client() client: ClientInfo,
  ) {
    await this.auth.forgotPassword(body, client);
    return { message: 'If an account exists for this email, a reset code has been sent.' };
  }

  @Public()
  @Throttle(STRICT)
  @Post('password/reset')
  @HttpCode(204)
  @ApiZodBody(resetPasswordSchema)
  async reset(
    @Body(new ZodPipe(resetPasswordSchema)) body: ResetPasswordInput,
    @Client() client: ClientInfo,
  ) {
    await this.auth.resetPassword(body, client);
  }

  @ApiBearerAuth()
  @Throttle(STRICT)
  @Post('password/change')
  @HttpCode(204)
  @ApiZodBody(changePasswordSchema)
  async change(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(changePasswordSchema)) body: ChangePasswordInput,
    @Client() client: ClientInfo,
  ) {
    await this.auth.changePassword(user.id, body, client);
  }
}
