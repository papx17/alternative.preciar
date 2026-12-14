import { Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserProfile } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { MissionsService } from './missions.service';

@ApiTags('Missions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('missions')
export class MissionsController {
  constructor(private readonly missionsService: MissionsService) {}

  @Get()
  list(@CurrentUser() user: UserProfile) {
    return this.missionsService.listForUser(user.id);
  }

  @Post(':id/claim')
  claim(
    @CurrentUser() user: UserProfile,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.missionsService.claim(user.id, id);
  }
}
