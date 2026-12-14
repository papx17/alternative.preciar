import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class UpdateUserPreferencesDto {
  @ApiPropertyOptional({
    description: 'Preferred city for feed and ranking filters',
    example: 'Madrid',
    maxLength: 80,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  city?: string;

  @ApiPropertyOptional({
    description: 'ISO 4217 3-letter currency code',
    example: 'USD',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString()
  @Matches(/^[A-Z]{3}$/, {
    message: 'currencyCode must be a 3-letter uppercase ISO code (e.g. USD)',
  })
  currencyCode?: string;

  @ApiPropertyOptional({
    description: 'Preferred UI locale code',
    example: 'es',
    maxLength: 16,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(16)
  locale?: string;
}
