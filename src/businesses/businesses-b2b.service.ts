import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PriceBadgeType, PriceReportStatus, UserRole } from '@prisma/client';
import { toNullableNumber, toNumber } from '../common/utils/decimal.util';
import { slugify } from '../common/utils/text.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  ActivateBoostDto,
  ImportCsvCatalogDto,
  RegisterOwnedBusinessDto,
  UpdateOwnedBusinessDto,
} from './dto/b2b-business.dto';

const BOOST_PRICES: Record<ActivateBoostDto['planId'], { label: string; price: number }> = {
  search_top: { label: 'Posicionamiento en búsqueda', price: 1.99 },
  feed_ad: { label: 'Publicidad en feed principal', price: 3.99 },
  nearby_push: { label: 'Notificar a usuarios cercanos', price: 4.99 },
};

@Injectable()
export class BusinessesB2bService {
  constructor(private readonly prisma: PrismaService) {}

  private serializeBusinessDetail(b: {
    id: string;
    name: string;
    slug: string;
    description: string | null;
    city: string;
    neighborhood: string | null;
    address: string | null;
    isOnline: boolean;
    isVerified: boolean;
    avatarUrl: string | null;
    bannerUrl: string | null;
    coverUrl: string | null;
    taxId: string | null;
    scheduleLabel: string | null;
    radiusKm: number;
    allowsChat: boolean;
    activeBoostPlan: string | null;
    boostExpiresAt: Date | null;
    hasDelivery: boolean;
    freeDeliveryAlways: boolean;
    freeDeliveryThreshold: unknown;
    deliveryFee: unknown;
    responseTimeLabel: string | null;
    ratingAvg: unknown;
    reviewCount: number;
    ownerId: string | null;
    category: { id: string; name: string; slug: string } | null;
  }, publicationsCount = 0) {
    return {
      ...b,
      freeDeliveryThreshold: toNullableNumber(b.freeDeliveryThreshold as never),
      deliveryFee: toNullableNumber(b.deliveryFee as never),
      ratingAvg: toNumber(b.ratingAvg as never),
      publicationsCount,
      accuracyPercent: 98,
    };
  }

  async getMine(userId: string) {
    const business = await this.prisma.business.findFirst({
      where: { ownerId: userId },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });
    if (!business) {
      return null;
    }

    const publicationsCount = await this.prisma.priceReport.count({
      where: { businessId: business.id },
    });
    return this.serializeBusinessDetail(business, publicationsCount);
  }

  async getPublicProfile(businessId: string) {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });
    if (!business) {
      throw new NotFoundException('Business not found');
    }

    const publicationsCount = await this.prisma.priceReport.count({
      where: { businessId: business.id },
    });
    return this.serializeBusinessDetail(business, publicationsCount);
  }

  async registerOwned(userId: string, dto: RegisterOwnedBusinessDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (user.level < 2) {
      throw new ForbiddenException(
        'Necesitas al menos Nivel 2 para registrar un perfil de negocio.',
      );
    }

    const existingOwned = await this.prisma.business.findFirst({
      where: { ownerId: userId },
    });
    if (existingOwned) {
      throw new BadRequestException('Ya tienes un perfil de negocio registrado.');
    }

    const baseSlug = slugify(dto.name) || 'negocio';
    const candidateSlug = `${baseSlug}-${Date.now().toString(36)}`;

    const created = await this.prisma.$transaction(async (tx) => {
      const biz = await tx.business.create({
        data: {
          name: dto.name.trim(),
          slug: candidateSlug,
          description:
            dto.description?.trim() ||
            'Comercio local verificado en Preciar con precios actualizados.',
          city: dto.city.trim(),
          neighborhood: dto.neighborhood?.trim() || null,
          address: dto.address.trim(),
          taxId: dto.taxId?.trim() || null,
          avatarUrl: dto.avatarUrl?.trim() || null,
          categoryId: dto.categoryId ?? null,
          ownerId: userId,
          isVerified: true,
          allowsChat: true,
          responseTimeLabel: '< 15 min',
        },
        include: {
          category: { select: { id: true, name: true, slug: true } },
        },
      });

      await tx.user.update({
        where: { id: userId },
        data: { role: UserRole.BUSINESS_OWNER },
      });

      return biz;
    });

    return this.serializeBusinessDetail(created, 0);
  }

  async updateOwned(
    userId: string,
    businessId: string,
    dto: UpdateOwnedBusinessDto,
  ) {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
    });
    if (!business) {
      throw new NotFoundException('Business not found');
    }
    if (business.ownerId !== userId) {
      throw new ForbiddenException('Only the business owner can update this profile');
    }

    const updated = await this.prisma.business.update({
      where: { id: businessId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
        ...(dto.city !== undefined ? { city: dto.city.trim() } : {}),
        ...(dto.neighborhood !== undefined ? { neighborhood: dto.neighborhood.trim() } : {}),
        ...(dto.address !== undefined ? { address: dto.address.trim() } : {}),
        ...(dto.scheduleLabel !== undefined ? { scheduleLabel: dto.scheduleLabel.trim() } : {}),
        ...(dto.avatarUrl !== undefined ? { avatarUrl: dto.avatarUrl } : {}),
        ...(dto.bannerUrl !== undefined ? { bannerUrl: dto.bannerUrl } : {}),
        ...(dto.coverUrl !== undefined ? { coverUrl: dto.coverUrl } : {}),
        ...(dto.hasDelivery !== undefined ? { hasDelivery: dto.hasDelivery } : {}),
        ...(dto.freeDeliveryAlways !== undefined
          ? { freeDeliveryAlways: dto.freeDeliveryAlways }
          : {}),
        ...(dto.freeDeliveryThreshold !== undefined
          ? { freeDeliveryThreshold: dto.freeDeliveryThreshold }
          : {}),
        ...(dto.deliveryFee !== undefined ? { deliveryFee: dto.deliveryFee } : {}),
        ...(dto.allowsChat !== undefined ? { allowsChat: dto.allowsChat } : {}),
        ...(dto.radiusKm !== undefined ? { radiusKm: dto.radiusKm } : {}),
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });

    const publicationsCount = await this.prisma.priceReport.count({
      where: { businessId: updated.id },
    });
    return this.serializeBusinessDetail(updated, publicationsCount);
  }

  async activateBoost(userId: string, businessId: string, dto: ActivateBoostDto) {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
    });
    if (!business) {
      throw new NotFoundException('Business not found');
    }
    if (business.ownerId !== userId) {
      throw new ForbiddenException('Only the business owner can activate a boost');
    }

    const plan = BOOST_PRICES[dto.planId];
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const updated = await this.prisma.business.update({
      where: { id: businessId },
      data: {
        activeBoostPlan: dto.planId,
        boostExpiresAt: expiresAt,
      },
    });

    return {
      businessId: updated.id,
      planId: dto.planId,
      planLabel: plan.label,
      price: plan.price,
      boostExpiresAt: updated.boostExpiresAt,
    };
  }

  async getPublications(userId: string, businessId: string, statusFilter?: string) {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
    });
    if (!business) {
      throw new NotFoundException('Business not found');
    }
    if (business.ownerId && business.ownerId !== userId) {
      throw new ForbiddenException('Only the business owner can view publications');
    }

    const all = await this.prisma.priceReport.findMany({
      where: { businessId },
      orderBy: { createdAt: 'desc' },
      include: {
        product: {
          select: { id: true, name: true, imageUrl: true, unitLabel: true },
        },
      },
    });

    const activeCount = all.filter((r) => r.status === PriceReportStatus.ACTIVE).length;
    const outOfStockCount = all.filter((r) => r.status === PriceReportStatus.OUT_OF_STOCK).length;
    const pausedCount = all.filter((r) => r.status === PriceReportStatus.PAUSED).length;

    const filtered = all.filter((r) => {
      if (!statusFilter || statusFilter === 'all') return true;
      return r.status === statusFilter;
    });

    return {
      summary: {
        activeCount,
        outOfStockCount,
        pausedCount,
        totalCount: all.length,
      },
      items: filtered.map((r) => ({
        id: r.id,
        productId: r.productId,
        price: toNumber(r.price),
        previousPrice: toNullableNumber(r.previousPrice),
        currencyCode: r.currencyCode,
        discountPercent: r.discountPercent,
        status: r.status,
        badgeType: r.badgeType,
        confirmationsCount: r.confirmationsCount,
        commentsCount: r.commentsCount,
        createdAt: r.createdAt,
        product: r.product,
      })),
    };
  }

  async importCsv(userId: string, businessId: string, dto: ImportCsvCatalogDto) {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
    });
    if (!business) {
      throw new NotFoundException('Business not found');
    }
    if (business.ownerId !== userId) {
      throw new ForbiddenException('Only the business owner can import catalog');
    }

    const lines = dto.csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length === 0) {
      throw new BadRequestException('El archivo CSV está vacío.');
    }

    const defaultCategory = await this.prisma.category.findFirst({
      orderBy: { sortOrder: 'asc' },
    });
    if (!defaultCategory) {
      throw new BadRequestException('No categories available');
    }

    let importedCount = 0;
    for (let i = 0; i < lines.length; i += 1) {
      const parts = lines[i].split(/[,;]/).map((p) => p.trim());
      if (i === 0 && parts[0].toLowerCase().includes('producto')) {
        continue;
      }
      const productName = parts[0];
      const priceVal = Number.parseFloat((parts[1] || '').replace(',', '.'));
      const prevVal = parts[2]
        ? Number.parseFloat(parts[2].replace(',', '.'))
        : null;

      if (!productName || !Number.isFinite(priceVal) || priceVal <= 0) {
        continue;
      }

      const normalizedName = productName.toLowerCase();
      let product = await this.prisma.product.findFirst({
        where: { normalizedName },
      });
      if (!product) {
        product = await this.prisma.product.create({
          data: {
            name: productName,
            normalizedName,
            categoryId: business.categoryId ?? defaultCategory.id,
          },
        });
      }

      const discountPercent =
        prevVal && Number.isFinite(prevVal) && prevVal > priceVal
          ? Math.round(((prevVal - priceVal) / prevVal) * 100)
          : null;

      await this.prisma.priceReport.create({
        data: {
          productId: product.id,
          businessId: business.id,
          authorId: userId,
          price: priceVal,
          previousPrice: prevVal && Number.isFinite(prevVal) ? prevVal : null,
          currencyCode: 'USD',
          discountPercent,
          notes: 'Importado desde catálogo CSV/Excel',
          status: PriceReportStatus.ACTIVE,
          badgeType: PriceBadgeType.VERIFIED,
        },
      });
      importedCount += 1;
    }

    return { importedCount };
  }
}
