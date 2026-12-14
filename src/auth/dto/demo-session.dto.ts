import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

export class DemoSessionDto {
  @ApiPropertyOptional({
    description: 'Optional demo user UUID to impersonate in Phase 1',
    example: '22222222-2222-4222-8222-222222222201',
  })
  @IsOptional()
  @IsUUID()
  userId?: string;
}
