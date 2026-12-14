import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { trimString, trimToUndefined } from '../../common/utils/text.util';

export class CreateCommentDto {
  @ApiProperty({
    description: 'Comment body text',
    example: 'Confirmado hoy en caja, siguen teniendo stock.',
  })
  @Transform(({ value }) => trimString(value))
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  @MaxLength(1000)
  body: string;

  @ApiPropertyOptional({
    description: 'Optional parent comment UUID for nested replies',
  })
  @IsOptional()
  @Transform(({ value }) => trimToUndefined(value))
  @IsUUID()
  parentId?: string;
}
