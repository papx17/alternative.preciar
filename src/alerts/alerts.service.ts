import { Injectable, NotFoundException } from '@nestjs/common';
import { AlertType } from '@prisma/client';
import { IsEnum, IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { toNullableNumber } from '../common/utils/decimal.util';
import { PrismaService } from '../prisma/prisma.service';

export class CreateAlertDto {
  @IsString()
  @MaxLength(160)
  productName!: string;

  @IsOptional()
  @IsUUID()
  productId?: string;

  @IsOptional()
  @IsUUID()
  businessId?: string;

  @IsOptional()
  @IsEnum(AlertType)
  alertType?: AlertType;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  targetPrice?: number;
}

@Injectable()
export class AlertsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string, type?: string) {
    const where: { userId: string; alertType?: AlertType } = { userId };
    if (type === 'PRICE_DROP' || type === 'STOCK') {
      where.alertType = type;
    }

    const alerts = await this.prisma.priceAlert.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        product: { select: { id: true, name: true, imageUrl: true } },
        business: { select: { id: true, name: true, city: true } },
      },
    });

    return alerts.map((a) => ({
      ...a,
      targetPrice: toNullableNumber(a.targetPrice),
      currentPrice: toNullableNumber(a.currentPrice),
    }));
  }

  async create(userId: string, dto: CreateAlertDto) {
    const alertType = dto.alertType ?? AlertType.PRICE_DROP;
    const statusText =
      alertType === AlertType.PRICE_DROP && dto.targetPrice != null
        ? `Vigilando bajada por debajo de $${dto.targetPrice.toFixed(2)}.`
        : 'Vigilando disponibilidad y avisos de stock.';

    const created = await this.prisma.priceAlert.create({
      data: {
        userId,
        productName: dto.productName.trim(),
        productId: dto.productId ?? null,
        businessId: dto.businessId ?? null,
        alertType,
        targetPrice: dto.targetPrice ?? null,
        statusText,
        isActive: true,
      },
      include: {
        product: { select: { id: true, name: true, imageUrl: true } },
        business: { select: { id: true, name: true, city: true } },
      },
    });

    return {
      ...created,
      targetPrice: toNullableNumber(created.targetPrice),
      currentPrice: toNullableNumber(created.currentPrice),
    };
  }

  async toggle(userId: string, alertId: string) {
    const existing = await this.prisma.priceAlert.findFirst({
      where: { id: alertId, userId },
    });
    if (!existing) {
      throw new NotFoundException('Alert not found');
    }

    const updated = await this.prisma.priceAlert.update({
      where: { id: alertId },
      data: { isActive: !existing.isActive },
    });
    return {
      ...updated,
      targetPrice: toNullableNumber(updated.targetPrice),
      currentPrice: toNullableNumber(updated.currentPrice),
    };
  }

  async remove(userId: string, alertId: string) {
    const existing = await this.prisma.priceAlert.findFirst({
      where: { id: alertId, userId },
    });
    if (!existing) {
      throw new NotFoundException('Alert not found');
    }
    await this.prisma.priceAlert.delete({ where: { id: alertId } });
    return { deleted: true, id: alertId };
  }
}
