import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UserProfile } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpdateUserPreferencesDto } from './dto/update-user-preferences.dto';
import { UserActivityResponse, UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me/activity')
  @ApiOperation({
    summary: 'Get activity stats, shared prices, comments, and saved prices',
  })
  @ApiResponse({ status: 200, description: 'User activity summary' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getActivity(@CurrentUser() user: UserProfile): Promise<UserActivityResponse> {
    return this.usersService.getActivity(user.id);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update authenticated user preferences' })
  @ApiResponse({ status: 200, description: 'Updated user profile' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  updatePreferences(
    @CurrentUser() user: UserProfile,
    @Body() dto: UpdateUserPreferencesDto,
  ): Promise<UserProfile> {
    return this.usersService.updatePreferences(user.id, dto);
  }
}
