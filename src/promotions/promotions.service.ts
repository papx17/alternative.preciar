import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PromotionType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { toNumber } from '../common/utils/decimal.util';
import { PrismaService } from '../prisma/prisma.service';

export class CreatePromotionDto {
  @IsUUID()
  businessId!: string;

  @IsString()
  @MaxLength(140)
  title!: string;

  @IsString()
  @MaxLength(500)
  description!: string;

  @IsOptional()
  @IsEnum(PromotionType)
  promoType?: PromotionType;

  @Type(() => Number)
  @IsNumber()
  @Min(0.01)
  originalPrice!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(95)
  discountPercent!: number;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  productIds?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(200)
  rafflePrize?: string;
}

@Injectable()
export class PromotionsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(type?: string, businessId?: string) {
    const where: {
      isActive: boolean;
      promoType?: PromotionType;
      businessId?: string;
    } = { isActive: true };

    if (type === 'COMBO' || type === 'DISCOUNT') {
      where.promoType = type;
    }
    if (businessId) {
      where.businessId = businessId;
    }

    const promos = await this.prisma.promotion.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        business: {
          select: { id: true, name: true, city: true, isVerified: true },
        },
        items: {
          include: {
            product: {
              select: { id: true, name: true, imageUrl: true },
            },
          },
        },
      },
    });

    return promos.map((p) => ({
      ...p,
      originalPrice: toNumber(p.originalPrice),
      finalPrice: toNumber(p.finalPrice),
    }));
  }

  async create(userId: string, dto: CreatePromotionDto) {
    const business = await this.prisma.business.findUnique({
      where: { id: dto.businessId },
    });
    if (!business) {
      throw new NotFoundException('Business not found');
    }
    if (business.ownerId && business.ownerId !== userId) {
      throw new ForbiddenException('Only the business owner can publish promotions');
    }

    const finalPrice = Number(
      (dto.originalPrice * (1 - dto.discountPercent / 100)).toFixed(2),
    );
    const hasRaffle = Boolean(dto.rafflePrize?.trim());

    const created = await this.prisma.promotion.create({
      data: {
        businessId: dto.businessId,
        title: dto.title.trim(),
        description: dto.description.trim(),
        promoType: dto.promoType ?? PromotionType.COMBO,
        originalPrice: dto.originalPrice,
        finalPrice,
        discountPercent: dto.discountPercent,
        rafflePrize: dto.rafflePrize?.trim() || null,
        raffleTicketLabel: hasRaffle ? '+1 boleto rifa' : null,
        isActive: true,
        items:
          dto.productIds && dto.productIds.length > 0
            ? {
                create: dto.productIds.map((productId) => ({
                  productId,
                  quantity: 1,
                })),
              }
            : undefined,
      },
      include: {
        business: {
          select: { id: true, name: true, city: true, isVerified: true },
        },
        items: {
          include: {
            product: {
              select: { id: true, name: true, imageUrl: true },
            },
          },
        },
      },
    });

    return {
      ...created,
      originalPrice: toNumber(created.originalPrice),
      finalPrice: toNumber(created.finalPrice),
    };
  }
}
