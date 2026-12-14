import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  AuthMeResponse,
  AuthProvidersStatus,
  AuthService,
  DemoSessionResponse,
} from './auth.service';
import { DemoUserSummary, UserProfile } from './auth.types';
import { CurrentUser } from './decorators/current-user.decorator';
import { DemoSessionDto } from './dto/demo-session.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { SocialLoginDto } from './dto/social-login.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('providers')
  @ApiOperation({
    summary: 'List supported authentication and social OAuth providers',
  })
  @ApiResponse({ status: 200, description: 'Available auth providers' })
  getProviders(): AuthProvidersStatus {
    return this.authService.getProviders();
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
    summary: 'Sign in or link account via Google, Facebook, or Apple OAuth',
  })
  @ApiResponse({ status: 200, description: 'Social session issued' })
  @ApiResponse({ status: 401, description: 'Invalid OAuth token' })
  socialLogin(@Body() dto: SocialLoginDto): Promise<DemoSessionResponse> {
    return this.authService.socialLogin(dto);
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
