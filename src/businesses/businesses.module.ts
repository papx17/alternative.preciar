import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { BusinessesB2bService } from './businesses-b2b.service';
import { BusinessesController } from './businesses.controller';
import { BusinessesService } from './businesses.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [BusinessesController],
  providers: [BusinessesService, BusinessesB2bService],
  exports: [BusinessesService, BusinessesB2bService],
})
export class BusinessesModule {}
