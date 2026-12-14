import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BusinessesModule } from '../businesses/businesses.module';
import { CommentsModule } from '../comments/comments.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ProductsModule } from '../products/products.module';
import { PriceReportsController } from './price-reports.controller';
import { PriceReportsService } from './price-reports.service';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    ProductsModule,
    BusinessesModule,
    CommentsModule,
  ],
  controllers: [PriceReportsController],
  providers: [PriceReportsService],
  exports: [PriceReportsService],
})
export class PriceReportsModule {}
