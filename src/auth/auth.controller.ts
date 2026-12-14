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
import { AuthMeResponse, AuthService, DemoSessionResponse } from './auth.service';
import { DemoUserSummary, UserProfile } from './auth.types';
import { CurrentUser } from './decorators/current-user.decorator';
import { DemoSessionDto } from './dto/demo-session.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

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
