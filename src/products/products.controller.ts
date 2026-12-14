import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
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
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { ProductSummaryShape } from '../common/utils/serializers.util';
import { CreateProductDto } from './dto/create-product.dto';
import { SearchProductsQueryDto } from './dto/search-products-query.dto';
import {
  ProductComparisonResponse,
  ProductSearchItem,
  ProductsService,
} from './products.service';

@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @ApiOperation({
    summary: 'Search products by query, category, or barcode with price aggregates',
  })
  @ApiResponse({ status: 200, description: 'Products matching query' })
  findAll(@Query() query: SearchProductsQueryDto): Promise<ProductSearchItem[]> {
    return this.productsService.findAll(query);
  }

  @Get(':id/comparison')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get store-by-store price comparison and comments for a product',
  })
  @ApiResponse({ status: 200, description: 'Product comparison details' })
  @ApiResponse({ status: 404, description: 'Product not found' })
  getComparison(
    @Param('id', new ParseUUIDPipe()) id: string,
    @CurrentUser() user: UserProfile | null,
  ): Promise<ProductComparisonResponse> {
    return this.productsService.getComparison(id, user?.id ?? null);
  }

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Quick-create a product in the catalog' })
  @ApiResponse({ status: 201, description: 'Product created' })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Category not found' })
  @ApiResponse({ status: 409, description: 'Duplicate barcode' })
  create(@Body() dto: CreateProductDto): Promise<ProductSummaryShape> {
    return this.productsService.create(dto);
  }
}
