import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export const DEVICE_PLATFORMS = ['ios', 'android', 'web'] as const;
export type DevicePlatformInput = (typeof DEVICE_PLATFORMS)[number];

export class RegisterDeviceTokenDto {
  @ApiProperty({
    description: 'FCM or Web Push registration token',
    example: 'fcm-token-android-0123456789abcdef',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  token!: string;

  @ApiProperty({ enum: DEVICE_PLATFORMS, example: 'android' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsString()
  @IsIn(DEVICE_PLATFORMS)
  platform!: DevicePlatformInput;

  @ApiPropertyOptional({ example: 'es' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() || undefined : undefined,
  )
  @IsString()
  @MaxLength(16)
  locale?: string;
}

export class UnregisterDeviceTokenDto {
  @ApiProperty({ example: 'fcm-token-android-0123456789abcdef' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MaxLength(512)
  token!: string;
}
