import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import {
  AuthMeResponse,
  AuthProvidersStatus,
  AuthService,
  DemoSessionResponse,
} from './auth.service';
import {
  DemoUserSummary,
  OAuthProfilePayload,
  UserProfile,
} from './auth.types';
import { CurrentUser } from './decorators/current-user.decorator';
import { DemoSessionDto } from './dto/demo-session.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { SocialLoginDto } from './dto/social-login.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import {
  FacebookOAuthGuard,
  GithubOAuthGuard,
  GoogleOAuthGuard,
  OAUTH_STATE_COOKIE_NAME,
} from './guards/oauth.guards';
import { OAuthStateService } from './oauth-state.service';
import { AUTH_COOKIE_NAME } from './strategies/jwt.strategy';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly oauthStateService: OAuthStateService,
    private readonly configService: ConfigService,
  ) {}

  private buildCookieOptions(maxAgeMs?: number) {
    const isProd = this.configService.get<string>('NODE_ENV') === 'production';
    const domain = this.configService.get<string>('COOKIE_DOMAIN')?.trim();
    return {
      httpOnly: true,
      sameSite: 'lax' as const,
      secure: isProd,
      path: '/',
      ...(domain ? { domain } : {}),
      ...(typeof maxAgeMs === 'number' ? { maxAge: maxAgeMs } : {}),
    };
  }

  private async handleProviderCallback(
    req: Request,
    res: Response,
    stateParam?: string,
  ): Promise<void> {
    const cookies = (req as Request & { cookies?: Record<string, string> })
      .cookies;
    const cookieNonce = cookies?.[OAUTH_STATE_COOKIE_NAME];
    res.clearCookie(OAUTH_STATE_COOKIE_NAME, { path: '/' });

    let redirectUri = this.oauthStateService.getDefaultRedirectUri();
    try {
      const verifiedState = this.oauthStateService.verifyState(
        stateParam,
        cookieNonce,
      );
      redirectUri = verifiedState.redirectUri;
    } catch {
      const sep = redirectUri.includes('?') ? '&' : '?';
      res.redirect(`${redirectUri}${sep}error=invalid_state`);
      return;
    }

    const oauthProfile = (req as Request & { user?: OAuthProfilePayload }).user;
    if (!oauthProfile) {
      const sep = redirectUri.includes('?') ? '&' : '?';
      res.redirect(`${redirectUri}${sep}error=oauth_failed`);
      return;
    }

    try {
      const session = await this.authService.handleOAuthCallback(oauthProfile);
      res.cookie(
        AUTH_COOKIE_NAME,
        session.accessToken,
        this.buildCookieOptions(7 * 24 * 60 * 60 * 1000),
      );
      const sep = redirectUri.includes('?') ? '&' : '?';
      res.redirect(
        `${redirectUri}${sep}token=${encodeURIComponent(session.accessToken)}`,
      );
    } catch (err) {
      const isMissingEmail =
        err instanceof BadRequestException && err.message === 'EMAIL_REQUIRED';
      const errorCode = isMissingEmail ? 'email_required' : 'oauth_failed';
      const sep = redirectUri.includes('?') ? '&' : '?';
      res.redirect(`${redirectUri}${sep}error=${errorCode}`);
    }
  }

  @Get('providers')
  @ApiOperation({
    summary: 'List supported authentication and social OAuth providers',
  })
  @ApiResponse({ status: 200, description: 'Available auth providers' })
  getProviders(): AuthProvidersStatus {
    return this.authService.getProviders();
  }

  @Get('google')
  @UseGuards(GoogleOAuthGuard)
  @ApiOperation({ summary: 'Initiate Google OAuth 2.0 login flow' })
  googleAuth(): void {
    // Redirect handled by Passport GoogleOAuthGuard
  }

  @Get('google/callback')
  @UseGuards(GoogleOAuthGuard)
  @ApiOperation({ summary: 'Handle Google OAuth 2.0 callback' })
  async googleCallback(
    @Req() req: Request,
    @Res() res: Response,
    @Query('state') state?: string,
  ): Promise<void> {
    await this.handleProviderCallback(req, res, state);
  }

  @Get('github')
  @UseGuards(GithubOAuthGuard)
  @ApiOperation({ summary: 'Initiate GitHub OAuth 2.0 login flow' })
  githubAuth(): void {
    // Redirect handled by Passport GithubOAuthGuard
  }

  @Get('github/callback')
  @UseGuards(GithubOAuthGuard)
  @ApiOperation({ summary: 'Handle GitHub OAuth 2.0 callback' })
  async githubCallback(
    @Req() req: Request,
    @Res() res: Response,
    @Query('state') state?: string,
  ): Promise<void> {
    await this.handleProviderCallback(req, res, state);
  }

  @Get('facebook')
  @UseGuards(FacebookOAuthGuard)
  @ApiOperation({ summary: 'Initiate Facebook OAuth 2.0 login flow' })
  facebookAuth(): void {
    // Redirect handled by Passport FacebookOAuthGuard
  }

  @Get('facebook/callback')
  @UseGuards(FacebookOAuthGuard)
  @ApiOperation({ summary: 'Handle Facebook OAuth 2.0 callback' })
  async facebookCallback(
    @Req() req: Request,
    @Res() res: Response,
    @Query('state') state?: string,
  ): Promise<void> {
    await this.handleProviderCallback(req, res, state);
  }

  @Get('demo-users')
  @ApiOperation({ summary: 'List demo users available for Phase 1 switching' })
  @ApiResponse({ status: 200, description: 'Demo users list' })
  getDemoUsers(): Promise<DemoUserSummary[]> {
    return this.authService.getDemoUsers();
  }

  @Post('demo-session')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Issue a standard JWT for a demo or default guest user' })
  @ApiResponse({ status: 200, description: 'JWT session issued' })
  @ApiResponse({ status: 404, description: 'Demo user not found' })
  createDemoSession(@Body() dto: DemoSessionDto): Promise<DemoSessionResponse> {
    return this.authService.createDemoSession(dto);
  }

  @Post('register')
  @ApiOperation({ summary: 'Register a new Preciar account with email & password' })
  @ApiResponse({ status: 201, description: 'Registered and JWT session issued' })
  @ApiResponse({ status: 409, description: 'Email already registered' })
  register(@Body() dto: RegisterDto): Promise<DemoSessionResponse> {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Sign in with email & password' })
  @ApiResponse({ status: 200, description: 'Authenticated and JWT session issued' })
  @ApiResponse({ status: 401, description: 'Invalid credentials' })
  login(@Body() dto: LoginDto): Promise<DemoSessionResponse> {
    return this.authService.login(dto);
  }

  @Post('social')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Sign in or link account via Google or Facebook OAuth token',
  })
  @ApiResponse({ status: 200, description: 'Social session issued' })
  @ApiResponse({ status: 401, description: 'Invalid OAuth token' })
  socialLogin(@Body() dto: SocialLoginDto): Promise<DemoSessionResponse> {
    return this.authService.socialLogin(dto);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Clear authentication cookie and end session' })
  @ApiResponse({ status: 200, description: 'Session closed' })
  logout(@Res({ passthrough: true }) res: Response): { ok: boolean } {
    res.clearCookie(AUTH_COOKIE_NAME, this.buildCookieOptions());
    res.clearCookie(OAUTH_STATE_COOKIE_NAME, { path: '/' });
    return { ok: true };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Return the authenticated user profile and stats' })
  @ApiResponse({ status: 200, description: 'Authenticated user profile' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getMe(@CurrentUser() user: UserProfile): Promise<AuthMeResponse> {
    return this.authService.getMe(user.id);
  }
}
