import { Injectable, NotFoundException } from '@nestjs/common';
import { IsBoolean, IsOptional } from 'class-validator';
import { toNullableNumber, toNumber } from '../common/utils/decimal.util';
import { PrismaService } from '../prisma/prisma.service';

export class UpdateFavoritePrefsDto {
  @IsOptional()
  @IsBoolean()
  notifyOffers?: boolean;

  @IsOptional()
  @IsBoolean()
  notifyStockRaffles?: boolean;
}

@Injectable()
export class FavoritesService {
  constructor(private readonly prisma: PrismaService) {}

  async listStores(userId: string) {
    const [businesses, favorites] = await Promise.all([
      this.prisma.business.findMany({
        orderBy: [{ ratingAvg: 'desc' }, { reviewCount: 'desc' }],
        take: 25,
      }),
      this.prisma.favoriteBusiness.findMany({
        where: { userId },
      }),
    ]);

    const favMap = new Map(favorites.map((f) => [f.businessId, f]));

    return businesses.map((b) => {
      const fav = favMap.get(b.id);
      return {
        businessId: b.id,
        name: b.name,
        city: b.city,
        neighborhood: b.neighborhood,
        isVerified: b.isVerified,
        hasDelivery: b.hasDelivery,
        freeDeliveryAlways: b.freeDeliveryAlways,
        freeDeliveryThreshold: toNullableNumber(b.freeDeliveryThreshold),
        ratingAvg: toNumber(b.ratingAvg),
        isFollowing: Boolean(fav),
        notifyOffers: fav?.notifyOffers ?? true,
        notifyStockRaffles: fav?.notifyStockRaffles ?? true,
      };
    });
  }

  async toggle(userId: string, businessId: string) {
    const business = await this.prisma.business.findUnique({ where: { id: businessId } });
    if (!business) {
      throw new NotFoundException('Business not found');
    }

    const existing = await this.prisma.favoriteBusiness.findUnique({
      where: { userId_businessId: { userId, businessId } },
    });

    if (existing) {
      await this.prisma.favoriteBusiness.delete({ where: { id: existing.id } });
      return {
        businessId,
        isFollowing: false,
        notifyOffers: false,
        notifyStockRaffles: false,
      };
    }

    const created = await this.prisma.favoriteBusiness.create({
      data: {
        userId,
        businessId,
        notifyOffers: true,
        notifyStockRaffles: true,
      },
    });
    return {
      businessId,
      isFollowing: true,
      notifyOffers: created.notifyOffers,
      notifyStockRaffles: created.notifyStockRaffles,
    };
  }

  async updatePreferences(
    userId: string,
    businessId: string,
    dto: UpdateFavoritePrefsDto,
  ) {
    const existing = await this.prisma.favoriteBusiness.findUnique({
      where: { userId_businessId: { userId, businessId } },
    });
    if (!existing) {
      throw new NotFoundException('Favorite store not found');
    }

    return this.prisma.favoriteBusiness.update({
      where: { id: existing.id },
      data: {
        notifyOffers: dto.notifyOffers ?? existing.notifyOffers,
        notifyStockRaffles: dto.notifyStockRaffles ?? existing.notifyStockRaffles,
      },
    });
  }
}
