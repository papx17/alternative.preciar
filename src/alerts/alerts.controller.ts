import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserProfile } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AlertsService, CreateAlertDto } from './alerts.service';

@ApiTags('Alerts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Get()
  findAll(@CurrentUser() user: UserProfile, @Query('type') type?: string) {
    return this.alertsService.findAll(user.id, type);
  }

  @Post()
  create(@CurrentUser() user: UserProfile, @Body() dto: CreateAlertDto) {
    return this.alertsService.create(user.id, dto);
  }

  @Post(':id/toggle')
  toggle(
    @CurrentUser() user: UserProfile,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.alertsService.toggle(user.id, id);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: UserProfile,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.alertsService.remove(user.id, id);
  }
}
