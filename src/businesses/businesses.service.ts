import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { toNumber } from '../common/utils/decimal.util';
import {
  AuthorSummary,
  BusinessSummary,
  serializeAuthorSummary,
  serializeBusinessSummary,
} from '../common/utils/serializers.util';
import { slugify } from '../common/utils/text.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBusinessReviewDto } from './dto/create-business-review.dto';
import { CreateBusinessDto } from './dto/create-business.dto';
import {
  BusinessFilterType,
  GetBusinessesQueryDto,
} from './dto/get-businesses-query.dto';

export interface BusinessReviewItem {
  id: string;
  businessId: string;
  authorId: string;
  rating: number;
  comment: string;
  isVerifiedPurchase: boolean;
  createdAt: Date;
  author: AuthorSummary;
}

export interface CreateBusinessReviewResponse {
  review: BusinessReviewItem;
  business: {
    id: string;
    ratingAvg: number;
    reviewCount: number;
  };
}

const BUSINESS_SELECT = {
  id: true,
  name: true,
  slug: true,
  description: true,
  categoryId: true,
  city: true,
  neighborhood: true,
  address: true,
  isOnline: true,
  isVerified: true,
  avatarUrl: true,
  coverUrl: true,
  hasDelivery: true,
  freeDeliveryAlways: true,
  freeDeliveryThreshold: true,
  deliveryFee: true,
  responseTimeLabel: true,
  ratingAvg: true,
  reviewCount: true,
  category: {
    select: {
      id: true,
      slug: true,
      name: true,
      icon: true,
    },
  },
} satisfies Prisma.BusinessSelect;

@Injectable()
export class BusinessesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: GetBusinessesQueryDto): Promise<BusinessSummary[]> {
    const filter: BusinessFilterType = query.filter ?? 'top';
    const where: Prisma.BusinessWhereInput = {};

    if (
      query.city &&
      !['all', 'todas'].includes(query.city.toLowerCase())
    ) {
      where.city = { contains: query.city, mode: 'insensitive' };
    }

    if (query.q) {
      where.OR = [
        { name: { contains: query.q, mode: 'insensitive' } },
        { neighborhood: { contains: query.q, mode: 'insensitive' } },
        { description: { contains: query.q, mode: 'insensitive' } },
        { city: { contains: query.q, mode: 'insensitive' } },
      ];
    }

    if (filter === 'delivery') {
      where.hasDelivery = true;
    }

    let orderBy: Prisma.BusinessOrderByWithRelationInput[];
    if (filter === 'delivery') {
      orderBy = [
        { freeDeliveryAlways: 'desc' },
        { ratingAvg: 'desc' },
        { reviewCount: 'desc' },
      ];
    } else if (filter === 'reviews') {
      orderBy = [
        { reviewCount: 'desc' },
        { ratingAvg: 'desc' },
        { name: 'asc' },
      ];
    } else {
      orderBy = [
        { ratingAvg: 'desc' },
        { reviewCount: 'desc' },
        { name: 'asc' },
      ];
    }

    const businesses = await this.prisma.business.findMany({
      where,
      orderBy,
      select: BUSINESS_SELECT,
    });

    return businesses.map((business) => serializeBusinessSummary(business));
  }

  async create(dto: CreateBusinessDto): Promise<BusinessSummary> {
    try {
      return await this.createInTx(this.prisma, dto);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const fallbackSuffix = `${Date.now().toString(36).slice(-5)}-${Math.random().toString(36).slice(2, 6)}`;
        return this.createInTx(this.prisma, dto, fallbackSuffix);
      }
      throw error;
    }
  }

  async createInTx(
    db: Prisma.TransactionClient | PrismaService,
    dto: CreateBusinessDto,
    slugSuffix?: string,
  ): Promise<BusinessSummary> {
    if (dto.categoryId) {
      const category = await db.category.findUnique({
        where: { id: dto.categoryId },
        select: { id: true },
      });
      if (!category) {
        throw new NotFoundException('Category not found');
      }
    }

    const baseSlug = slugify(dto.name);
    let candidateSlug = slugSuffix ? `${baseSlug}-${slugSuffix}` : baseSlug;
    let suffix = 2;

    while (
      await db.business.findUnique({
        where: { slug: candidateSlug },
        select: { id: true },
      })
    ) {
      candidateSlug = `${baseSlug}-${suffix}`;
      suffix += 1;
    }

    const data: Prisma.BusinessCreateInput = {
      name: dto.name,
      slug: candidateSlug,
      city: dto.city,
      neighborhood: dto.neighborhood ?? null,
      address: dto.address ?? null,
      hasDelivery: dto.hasDelivery ?? false,
      ...(dto.categoryId
        ? { category: { connect: { id: dto.categoryId } } }
        : {}),
    };

    const created = await db.business.create({
      data,
      select: BUSINESS_SELECT,
    });
    return serializeBusinessSummary(created);
  }

  async getReviews(businessId: string): Promise<BusinessReviewItem[]> {
    const business = await this.prisma.business.findUnique({
      where: { id: businessId },
      select: { id: true },
    });
    if (!business) {
      throw new NotFoundException('Business not found');
    }

    const reviews = await this.prisma.businessReview.findMany({
      where: { businessId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        businessId: true,
        authorId: true,
        rating: true,
        comment: true,
        isVerifiedPurchase: true,
        createdAt: true,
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
    });

    return reviews.map((review) => ({
      id: review.id,
      businessId: review.businessId,
      authorId: review.authorId,
      rating: review.rating,
      comment: review.comment,
      isVerifiedPurchase: review.isVerifiedPurchase,
      createdAt: review.createdAt,
      author: serializeAuthorSummary(review.author),
    }));
  }

  async createReview(
    businessId: string,
    dto: CreateBusinessReviewDto,
    userId: string,
  ): Promise<CreateBusinessReviewResponse> {
    return this.prisma.$transaction(async (tx) => {
      const business = await tx.business.findUnique({
        where: { id: businessId },
        select: { id: true },
      });
      if (!business) {
        throw new NotFoundException('Business not found');
      }

      const review = await tx.businessReview.create({
        data: {
          businessId,
          authorId: userId,
          rating: dto.rating,
          comment: dto.comment,
          isVerifiedPurchase: dto.isVerifiedPurchase ?? false,
        },
        select: {
          id: true,
          businessId: true,
          authorId: true,
          rating: true,
          comment: true,
          isVerifiedPurchase: true,
          createdAt: true,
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
      });

      const agg = await tx.businessReview.aggregate({
        where: { businessId },
        _count: { id: true },
        _avg: { rating: true },
      });

      const reviewCount = agg._count.id;
      const ratingAvg = agg._avg.rating
        ? Number(agg._avg.rating.toFixed(2))
        : 0;

      const updated = await tx.business.update({
        where: { id: businessId },
        data: { reviewCount, ratingAvg },
        select: { id: true, ratingAvg: true, reviewCount: true },
      });

      return {
        review: {
          id: review.id,
          businessId: review.businessId,
          authorId: review.authorId,
          rating: review.rating,
          comment: review.comment,
          isVerifiedPurchase: review.isVerifiedPurchase,
          createdAt: review.createdAt,
          author: serializeAuthorSummary(review.author),
        },
        business: {
          id: updated.id,
          ratingAvg: toNumber(updated.ratingAvg),
          reviewCount: updated.reviewCount,
        },
      };
    });
  }
}
