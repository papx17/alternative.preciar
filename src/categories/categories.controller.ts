import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CategoriesService, CategorySummary } from './categories.service';

@ApiTags('Categories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: 'List canonical categories ordered by sortOrder' })
  @ApiResponse({ status: 200, description: 'Ordered categories catalog' })
  findAll(): Promise<CategorySummary[]> {
    return this.categoriesService.findAll();
  }
}
