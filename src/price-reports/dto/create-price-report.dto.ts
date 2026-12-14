import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsISO8601,
  IsNumber,
  IsObject,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { CreateBusinessDto } from '../../businesses/dto/create-business.dto';
import {
  toOptionalNumber,
  toRequiredNumber,
  trimToUndefined,
  trimUpperToUndefined,
} from '../../common/utils/text.util';
import { CreateProductDto } from '../../products/dto/create-product.dto';

export class CreatePriceReportDto {
  @ApiPropertyOptional({ description: 'Existing product UUID (XOR with newProduct)' })
  @IsOptional()
  @Transform(({ value }) => trimToUndefined(value))
  @IsUUID()
  productId?: string;

  @ApiPropertyOptional({ type: () => CreateProductDto, description: 'Inline new product (XOR with productId)' })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => CreateProductDto)
  newProduct?: CreateProductDto;

  @ApiPropertyOptional({ description: 'Existing business UUID (XOR with newBusiness)' })
  @IsOptional()
  @Transform(({ value }) => trimToUndefined(value))
  @IsUUID()
  businessId?: string;

  @ApiPropertyOptional({ type: () => CreateBusinessDto, description: 'Inline new business (XOR with businessId)' })
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => CreateBusinessDto)
  newBusiness?: CreateBusinessDto;

  @ApiProperty({ example: 6.45 })
  @Transform(({ value }) => toRequiredNumber(value))
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(99999999.99)
  price: number;

  @ApiPropertyOptional({ example: 8.9 })
  @IsOptional()
  @Transform(({ value }) => toOptionalNumber(value))
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(99999999.99)
  previousPrice?: number;

  @ApiPropertyOptional({ example: 'USD', default: 'USD' })
  @IsOptional()
  @Transform(({ value }) => trimUpperToUndefined(value))
  @Matches(/^[A-Z]{3}$/, {
    message: 'currencyCode must be a 3-letter ISO currency code',
  })
  currencyCode?: string;

  @ApiPropertyOptional({
    example: '/uploads/ticket-sample.png',
    description: 'http(s) URL or /uploads/ relative path',
  })
  @IsOptional()
  @Transform(({ value }) => trimToUndefined(value))
  @IsString()
  @MaxLength(500)
  @Matches(/^(https?:\/\/|\/uploads\/).+/i, {
    message: 'proofImageUrl must be an http(s) URL or /uploads/ path',
  })
  proofImageUrl?: string;

  @ApiPropertyOptional({ example: 'Pasillo 4, promoción hasta fin de semana.' })
  @IsOptional()
  @Transform(({ value }) => trimToUndefined(value))
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiPropertyOptional({ example: '2026-12-31T23:59:59.000Z' })
  @IsOptional()
  @Transform(({ value }) => trimToUndefined(value))
  @IsISO8601()
  expiresAt?: string;
}
