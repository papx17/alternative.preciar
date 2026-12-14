import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class UploadBlobDto {
  @ApiProperty({
    description:
      'Base64-encoded image payload or data URI (data:image/<type>;base64,...)',
    example:
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  })
  @IsString()
  @IsNotEmpty()
  data!: string;

  @ApiPropertyOptional({
    example: 'image/jpeg',
    description: 'Optional MIME type (image/jpeg, image/png, image/webp)',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : undefined,
  )
  @IsString()
  @MaxLength(64)
  mimeType?: string;

  @ApiPropertyOptional({
    example: 'ticket.jpg',
    description: 'Optional original filename',
  })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() || undefined : undefined,
  )
  @IsString()
  @MaxLength(200)
  filename?: string;
}
