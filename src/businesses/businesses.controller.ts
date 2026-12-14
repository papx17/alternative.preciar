import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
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
import { BusinessSummary } from '../common/utils/serializers.util';
import { BusinessesB2bService } from './businesses-b2b.service';
import {
  BusinessReviewItem,
  BusinessesService,
  CreateBusinessReviewResponse,
} from './businesses.service';
import {
  ActivateBoostDto,
  ImportCsvCatalogDto,
  RegisterOwnedBusinessDto,
  UpdateOwnedBusinessDto,
} from './dto/b2b-business.dto';
import { CreateBusinessReviewDto } from './dto/create-business-review.dto';
import { CreateBusinessDto } from './dto/create-business.dto';
import { GetBusinessesQueryDto } from './dto/get-businesses-query.dto';

@ApiTags('Businesses')
@Controller('businesses')
export class BusinessesController {
  constructor(
    private readonly businessesService: BusinessesService,
    private readonly businessesB2bService: BusinessesB2bService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List and rank businesses by top, delivery, or reviews' })
  @ApiResponse({ status: 200, description: 'Ranked businesses list' })
  findAll(@Query() query: GetBusinessesQueryDto): Promise<BusinessSummary[]> {
    return this.businessesService.findAll(query);
  }

  @Get('mine')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the business owned by the authenticated user' })
  getMine(@CurrentUser() user: UserProfile) {
    return this.businessesB2bService.getMine(user.id);
  }

  @Post('register')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Register an owned business profile (requires Level 2+)' })
  registerOwned(
    @CurrentUser() user: UserProfile,
    @Body() dto: RegisterOwnedBusinessDto,
  ) {
    return this.businessesB2bService.registerOwned(user.id, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get public business profile' })
  getPublicProfile(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.businessesB2bService.getPublicProfile(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update owned business profile, media, delivery, or chat settings' })
  updateOwned(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: UserProfile,
    @Body() dto: UpdateOwnedBusinessDto,
  ) {
    return this.businessesB2bService.updateOwned(user.id, id, dto);
  }

  @Post(':id/boost')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Activate a promotion boost plan for owned business' })
  activateBoost(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: UserProfile,
    @Body() dto: ActivateBoostDto,
  ) {
    return this.businessesB2bService.activateBoost(user.id, id, dto);
  }

  @Get(':id/publications')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List owned business price publications' })
  getPublications(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: UserProfile,
    @Query('status') status?: string,
  ) {
    return this.businessesB2bService.getPublications(user.id, id, status);
  }

  @Post(':id/import-csv')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Bulk import price reports from CSV text' })
  importCsv(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: UserProfile,
    @Body() dto: ImportCsvCatalogDto,
  ) {
    return this.businessesB2bService.importCsv(user.id, id, dto);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Quick-create a new business while reporting a price' })
  @ApiResponse({ status: 201, description: 'Business created' })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Category not found' })
  create(@Body() dto: CreateBusinessDto): Promise<BusinessSummary> {
    return this.businessesService.create(dto);
  }

  @Get(':id/reviews')
  @ApiOperation({ summary: 'List customer reviews for a business' })
  @ApiResponse({ status: 200, description: 'Business reviews ordered newest first' })
  @ApiResponse({ status: 404, description: 'Business not found' })
  getReviews(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<BusinessReviewItem[]> {
    return this.businessesService.getReviews(id);
  }

  @Post(':id/reviews')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Submit a review and recalculate business rating atomically' })
  @ApiResponse({ status: 201, description: 'Review created and rating updated' })
  @ApiResponse({ status: 400, description: 'Invalid review input' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Business not found' })
  createReview(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateBusinessReviewDto,
    @CurrentUser() user: UserProfile,
  ): Promise<CreateBusinessReviewResponse> {
    return this.businessesService.createReview(id, dto, user.id);
  }
}
