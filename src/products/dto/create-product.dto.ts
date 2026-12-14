import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { trimString, trimToUndefined } from '../../common/utils/text.util';

export class CreateProductDto {
  @ApiProperty({ example: 'Aceite de oliva virgen extra Carbonell 1L' })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @IsNotEmpty()
  @MinLength(2)
  @MaxLength(160)
  name: string;

  @ApiProperty({ description: 'Category UUID' })
  @IsUUID()
  categoryId: string;

  @ApiPropertyOptional({ example: 'Carbonell' })
  @IsOptional()
  @Transform(({ value }) => trimToUndefined(value))
  @IsString()
  @MaxLength(80)
  brand?: string;

  @ApiPropertyOptional({ example: '8410010200015' })
  @IsOptional()
  @Transform(({ value }) => trimToUndefined(value))
  @IsString()
  @MinLength(3)
  @MaxLength(64)
  barcode?: string;

  @ApiPropertyOptional({ example: '1L' })
  @IsOptional()
  @Transform(({ value }) => trimToUndefined(value))
  @IsString()
  @MaxLength(40)
  unitLabel?: string;

  @ApiPropertyOptional({
    example: '/uploads/product-sample.png',
    description: 'http(s) URL or /uploads/ relative path',
  })
  @IsOptional()
  @Transform(({ value }) => trimToUndefined(value))
  @IsString()
  @MaxLength(500)
  @Matches(/^(https?:\/\/|\/uploads\/).+/i, {
    message: 'imageUrl must be an http(s) URL or /uploads/ path',
  })
  imageUrl?: string;
}
