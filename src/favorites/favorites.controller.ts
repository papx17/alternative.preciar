import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserProfile } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { FavoritesService, UpdateFavoritePrefsDto } from './favorites.service';

@ApiTags('Favorites')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @Get()
  list(@CurrentUser() user: UserProfile) {
    return this.favoritesService.listStores(user.id);
  }

  @Post(':businessId/toggle')
  toggle(
    @CurrentUser() user: UserProfile,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
  ) {
    return this.favoritesService.toggle(user.id, businessId);
  }

  @Patch(':businessId')
  updatePreferences(
    @CurrentUser() user: UserProfile,
    @Param('businessId', new ParseUUIDPipe()) businessId: string,
    @Body() dto: UpdateFavoritePrefsDto,
  ) {
    return this.favoritesService.updatePreferences(user.id, businessId, dto);
  }
}
