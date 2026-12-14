import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { trimToUndefined } from '../../common/utils/text.util';

export const BUSINESS_FILTERS = ['top', 'delivery', 'reviews'] as const;
export type BusinessFilterType = (typeof BUSINESS_FILTERS)[number];

export class GetBusinessesQueryDto {
  @ApiPropertyOptional({
    enum: BUSINESS_FILTERS,
    default: 'top',
    description: 'Ranking filter: top, delivery, or reviews',
  })
  @IsOptional()
  @Transform(({ value }) => {
    const cleaned = trimToUndefined(value);
    return typeof cleaned === 'string' ? cleaned.toLowerCase() : cleaned;
  })
  @IsIn(BUSINESS_FILTERS)
  filter?: BusinessFilterType = 'top';

  @ApiPropertyOptional({ description: 'Filter by city name' })
  @IsOptional()
  @Transform(({ value }) => trimToUndefined(value))
  @IsString()
  @MaxLength(80)
  city?: string;

  @ApiPropertyOptional({ description: 'Search query by business name or neighborhood' })
  @IsOptional()
  @Transform(({ value }) => trimToUndefined(value))
  @IsString()
  @MaxLength(120)
  q?: string;
}
