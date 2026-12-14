import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { PriceReportStatus } from '@prisma/client';
import { IsEnum } from 'class-validator';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UserProfile } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { CreatePriceReportDto } from './dto/create-price-report.dto';
import { GetPriceReportsQueryDto } from './dto/get-price-reports-query.dto';
import {
  PaginatedPriceFeedResponse,
  PriceFeedItem,
  PriceReportDetailResponse,
  PriceReportsService,
  ToggleConfirmResponse,
  ToggleSaveResponse,
} from './price-reports.service';

export class UpdatePriceReportStatusDto {
  @IsEnum(PriceReportStatus)
  status!: PriceReportStatus;
}

@ApiTags('Price Reports')
@Controller('price-reports')
export class PriceReportsController {
  constructor(private readonly priceReportsService: PriceReportsService) {}

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get paginated price feed with filters, competitor strips, and preview comment',
  })
  @ApiResponse({ status: 200, description: 'Paginated price feed' })
  findAll(
    @Query() query: GetPriceReportsQueryDto,
    @CurrentUser() user: UserProfile | null,
  ): Promise<PaginatedPriceFeedResponse> {
    return this.priceReportsService.findAll(query, user?.id ?? null);
  }

  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get price report detail with store comparison and nested comments',
  })
  @ApiResponse({ status: 200, description: 'Price report detail' })
  @ApiResponse({ status: 404, description: 'Price report not found' })
  findOne(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: UserProfile | null,
  ): Promise<PriceReportDetailResponse> {
    return this.priceReportsService.findOne(id, user?.id ?? null);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Publish a new price report (existing or inline product/business)',
  })
  @ApiResponse({ status: 201, description: 'Price report created' })
  @ApiResponse({ status: 400, description: 'Invalid input or XOR violation' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Product, business, or category not found' })
  @ApiResponse({ status: 409, description: 'Duplicate barcode on newProduct' })
  create(
    @Body() dto: CreatePriceReportDto,
    @CurrentUser() user: UserProfile,
  ): Promise<PriceFeedItem> {
    return this.priceReportsService.create(dto, user.id);
  }

  @Post(':id/confirm')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Atomically toggle price confirmation and promote badge to VERIFIED at >= 3',
  })
  @ApiResponse({ status: 200, description: 'Confirmation state updated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Price report not found' })
  toggleConfirm(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: UserProfile,
  ): Promise<ToggleConfirmResponse> {
    return this.priceReportsService.toggleConfirm(id, user.id);
  }

  @Post(':id/save')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Atomically toggle bookmark on a price report' })
  @ApiResponse({ status: 200, description: 'Saved state updated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Price report not found' })
  toggleSave(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: UserProfile,
  ): Promise<ToggleSaveResponse> {
    return this.priceReportsService.toggleSave(id, user.id);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update status (ACTIVE, OUT_OF_STOCK, PAUSED) on a price report' })
  updateStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdatePriceReportStatusDto,
    @CurrentUser() user: UserProfile,
  ) {
    return this.priceReportsService.updateStatus(id, user.id, dto.status);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a price report owned by user or business' })
  remove(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: UserProfile,
  ) {
    return this.priceReportsService.deleteReport(id, user.id);
  }
}
