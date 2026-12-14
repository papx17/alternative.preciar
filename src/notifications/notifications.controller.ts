import {
  Body,
  Controller,
  Delete,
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
import { UserProfile } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  RegisterDeviceTokenDto,
  UnregisterDeviceTokenDto,
} from './dto/device-token.dto';
import {
  DeviceTokenSummary,
  NotificationsService,
  PushDispatchResult,
} from './notifications.service';

@ApiTags('Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get('tokens')
  @ApiOperation({ summary: 'List registered FCM device tokens for current user' })
  @ApiResponse({ status: 200, description: 'Registered tokens list' })
  listTokens(@CurrentUser() user: UserProfile): Promise<DeviceTokenSummary[]> {
    return this.notificationsService.listUserTokens(user.id);
  }

  @Post('tokens')
  @ApiOperation({ summary: 'Register or refresh a device FCM push token' })
  @ApiResponse({ status: 201, description: 'Device token registered' })
  registerToken(
    @CurrentUser() user: UserProfile,
    @Body() dto: RegisterDeviceTokenDto,
  ): Promise<DeviceTokenSummary> {
    return this.notificationsService.registerToken(user.id, dto);
  }

  @Delete('tokens')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Unregister a device FCM push token' })
  @ApiResponse({ status: 200, description: 'Device token removed' })
  unregisterToken(
    @CurrentUser() user: UserProfile,
    @Body() dto: UnregisterDeviceTokenDto,
  ): Promise<{ removed: number }> {
    return this.notificationsService.unregisterToken(user.id, dto.token);
  }

  @Post('test')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Dispatch a test push notification to current user devices' })
  @ApiResponse({ status: 200, description: 'Test dispatch summary' })
  sendTest(@CurrentUser() user: UserProfile): Promise<PushDispatchResult> {
    return this.notificationsService.sendTestNotification(user.id);
  }
}
