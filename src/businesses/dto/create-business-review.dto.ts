import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { toRequiredNumber, trimString } from '../../common/utils/text.util';

export class CreateBusinessReviewDto {
  @ApiProperty({ minimum: 1, maximum: 5, example: 5 })
  @Transform(({ value }) => toRequiredNumber(value))
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @ApiProperty({ example: 'Excelente atención y precios siempre actualizados.' })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(1000)
  comment: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isVerifiedPurchase?: boolean;
}
