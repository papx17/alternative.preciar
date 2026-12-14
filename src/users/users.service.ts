import { Injectable, NotFoundException } from '@nestjs/common';
import { PriceBadgeType, PriceReportStatus } from '@prisma/client';
import { UserProfile, serializeUserProfile } from '../auth/auth.types';
import { toNullableNumber, toNumber } from '../common/utils/decimal.util';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateUserPreferencesDto } from './dto/update-user-preferences.dto';

export interface SerializedActivityBusiness {
  id: string;
  name: string;
  slug: string;
  city: string;
  neighborhood: string | null;
  isVerified: boolean;
  ratingAvg: number;
  deliveryFee: number | null;
  freeDeliveryThreshold: number | null;
}

export interface SerializedActivityPriceReport {
  id: string;
  productId: string;
  businessId: string;
  authorId: string;
  price: number;
  previousPrice: number | null;
  currencyCode: string;
  discountPercent: number | null;
  proofImageUrl: string | null;
  notes: string | null;
  status: PriceReportStatus;
  badgeType: PriceBadgeType;
  confirmationsCount: number;
  commentsCount: number;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  product: {
    id: string;
    name: string;
    brand: string | null;
    unitLabel: string | null;
    imageUrl: string | null;
    category: {
      id: string;
      slug: string;
      name: string;
      icon: string | null;
    };
  };
  business: SerializedActivityBusiness;
}

export interface SerializedSavedPriceItem
  extends SerializedActivityPriceReport {
  savedAt: Date;
  author: {
    id: string;
    displayName: string;
    initials: string;
    avatarUrl: string | null;
    level: number;
  };
}

export interface SerializedActivityComment {
  id: string;
  priceReportId: string;
  authorId: string;
  parentId: string | null;
  body: string;
  likesCount: number;
  createdAt: Date;
  priceReport: {
    id: string;
    productId: string;
    price: number;
    currencyCode: string;
    product: {
      id: string;
      name: string;
      unitLabel: string | null;
    };
    business: {
      id: string;
      name: string;
      city: string;
    };
  };
}

export interface UserActivityResponse {
  stats: {
    pricesCount: number;
    commentsCount: number;
    estimatedSaved: number;
  };
  sharedPrices: SerializedActivityPriceReport[];
  comments: SerializedActivityComment[];
  savedPrices: SerializedSavedPriceItem[];
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getActivity(userId: string): Promise<UserActivityResponse> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const [
      pricesCount,
      commentsCount,
      sharedPricesRaw,
      commentsRaw,
      savedPricesRaw,
    ] = await Promise.all([
      this.prisma.priceReport.count({ where: { authorId: userId } }),
      this.prisma.comment.count({ where: { authorId: userId } }),
      this.prisma.priceReport.findMany({
        where: { authorId: userId },
        orderBy: { createdAt: 'desc' },
        include: {
          product: {
            select: {
              id: true,
              name: true,
              brand: true,
              unitLabel: true,
              imageUrl: true,
              category: {
                select: {
                  id: true,
                  slug: true,
                  name: true,
                  icon: true,
                },
              },
            },
          },
          business: {
            select: {
              id: true,
              name: true,
              slug: true,
              city: true,
              neighborhood: true,
              isVerified: true,
              ratingAvg: true,
              deliveryFee: true,
              freeDeliveryThreshold: true,
            },
          },
        },
      }),
      this.prisma.comment.findMany({
        where: { authorId: userId },
        orderBy: { createdAt: 'desc' },
        include: {
          priceReport: {
            select: {
              id: true,
              productId: true,
              price: true,
              currencyCode: true,
              product: {
                select: {
                  id: true,
                  name: true,
                  unitLabel: true,
                },
              },
              business: {
                select: {
                  id: true,
                  name: true,
                  city: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.savedPriceReport.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        include: {
          priceReport: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  brand: true,
                  unitLabel: true,
                  imageUrl: true,
                  category: {
                    select: {
                      id: true,
                      slug: true,
                      name: true,
                      icon: true,
                    },
                  },
                },
              },
              business: {
                select: {
                  id: true,
                  name: true,
                  slug: true,
                  city: true,
                  neighborhood: true,
                  isVerified: true,
                  ratingAvg: true,
                  deliveryFee: true,
                  freeDeliveryThreshold: true,
                },
              },
              author: {
                select: {
                  id: true,
                  displayName: true,
                  initials: true,
                  avatarUrl: true,
                  level: true,
                },
              },
            },
          },
        },
      }),
    ]);

    const sharedPrices: SerializedActivityPriceReport[] = sharedPricesRaw.map(
      (report) => ({
        id: report.id,
        productId: report.productId,
        businessId: report.businessId,
        authorId: report.authorId,
        price: toNumber(report.price),
        previousPrice: toNullableNumber(report.previousPrice),
        currencyCode: report.currencyCode,
        discountPercent: report.discountPercent,
        proofImageUrl: report.proofImageUrl,
        notes: report.notes,
        status: report.status,
        badgeType: report.badgeType,
        confirmationsCount: report.confirmationsCount,
        commentsCount: report.commentsCount,
        expiresAt: report.expiresAt,
        createdAt: report.createdAt,
        updatedAt: report.updatedAt,
        product: report.product,
        business: {
          ...report.business,
          ratingAvg: toNumber(report.business.ratingAvg),
          deliveryFee: toNullableNumber(report.business.deliveryFee),
          freeDeliveryThreshold: toNullableNumber(
            report.business.freeDeliveryThreshold,
          ),
        },
      }),
    );

    const comments: SerializedActivityComment[] = commentsRaw.map(
      (comment) => ({
        id: comment.id,
        priceReportId: comment.priceReportId,
        authorId: comment.authorId,
        parentId: comment.parentId,
        body: comment.body,
        likesCount: comment.likesCount,
        createdAt: comment.createdAt,
        priceReport: {
          id: comment.priceReport.id,
          productId: comment.priceReport.productId,
          price: toNumber(comment.priceReport.price),
          currencyCode: comment.priceReport.currencyCode,
          product: comment.priceReport.product,
          business: comment.priceReport.business,
        },
      }),
    );

    const savedPrices: SerializedSavedPriceItem[] = savedPricesRaw.map(
      (saved) => ({
        id: saved.priceReport.id,
        productId: saved.priceReport.productId,
        businessId: saved.priceReport.businessId,
        authorId: saved.priceReport.authorId,
        price: toNumber(saved.priceReport.price),
        previousPrice: toNullableNumber(saved.priceReport.previousPrice),
        currencyCode: saved.priceReport.currencyCode,
        discountPercent: saved.priceReport.discountPercent,
        proofImageUrl: saved.priceReport.proofImageUrl,
        notes: saved.priceReport.notes,
        status: saved.priceReport.status,
        badgeType: saved.priceReport.badgeType,
        confirmationsCount: saved.priceReport.confirmationsCount,
        commentsCount: saved.priceReport.commentsCount,
        expiresAt: saved.priceReport.expiresAt,
        createdAt: saved.priceReport.createdAt,
        updatedAt: saved.priceReport.updatedAt,
        savedAt: saved.createdAt,
        product: saved.priceReport.product,
        business: {
          ...saved.priceReport.business,
          ratingAvg: toNumber(saved.priceReport.business.ratingAvg),
          deliveryFee: toNullableNumber(saved.priceReport.business.deliveryFee),
          freeDeliveryThreshold: toNullableNumber(
            saved.priceReport.business.freeDeliveryThreshold,
          ),
        },
        author: saved.priceReport.author,
      }),
    );

    return {
      stats: {
        pricesCount,
        commentsCount,
        estimatedSaved: toNumber(user.estimatedSaved),
      },
      sharedPrices,
      comments,
      savedPrices,
    };
  }

  async updatePreferences(
    userId: string,
    dto: UpdateUserPreferencesDto,
  ): Promise<UserProfile> {
    const data: { city?: string; currencyCode?: string; locale?: string } = {};

    if (dto.city !== undefined) {
      data.city = dto.city;
    }
    if (dto.currencyCode !== undefined) {
      data.currencyCode = dto.currencyCode;
    }
    if (dto.locale !== undefined) {
      data.locale = dto.locale;
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data,
    });

    return serializeUserProfile(updated);
  }
}
