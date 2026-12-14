import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PriceBadgeType, PriceReportStatus, Prisma } from '@prisma/client';
import { BusinessesService } from '../businesses/businesses.service';
import { CommentNode, CommentsService } from '../comments/comments.service';
import { toNullableNumber, toNumber } from '../common/utils/decimal.util';
import {
  AuthorSummary,
  BusinessSummary,
  ProductSummaryShape,
  serializeAuthorSummary,
  serializeBusinessSummary,
} from '../common/utils/serializers.util';
import { isUuid, normalizeText } from '../common/utils/text.util';
import { PrismaService } from '../prisma/prisma.service';
import { MissionsService } from '../missions/missions.service';
import { NotificationsService } from '../notifications/notifications.service';
import {
  ProductComparisonItem,
  ProductsService,
} from '../products/products.service';
import { CreatePriceReportDto } from './dto/create-price-report.dto';
import { GetPriceReportsQueryDto } from './dto/get-price-reports-query.dto';

export const POINTS_PER_PRICE_REPORT = 20;
export const VERIFIED_CONFIRMATION_THRESHOLD = 3;
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export function calculateDiscountPercent(
  price: number,
  previousPrice?: number | null,
): number | null {
  if (
    previousPrice === null ||
    previousPrice === undefined ||
    !Number.isFinite(previousPrice) ||
    !Number.isFinite(price) ||
    previousPrice <= price
  ) {
    return null;
  }

  const pct = Math.round((1 - price / previousPrice) * 100);
  return pct > 0 ? pct : null;
}

export function calculateUserLevel(points: number): number {
  if (points >= 2000) return 5;
  if (points >= 1000) return 4;
  if (points >= 500) return 3;
  if (points >= 200) return 2;
  return 1;
}

export interface CompetitorStoreSummary {
  businessId: string;
  businessName: string;
  price: number;
  currencyCode: string;
}

export interface PreviewCommentSummary {
  id: string;
  body: string;
  createdAt: Date;
  author: {
    id: string;
    displayName: string;
    initials: string;
    avatarUrl: string | null;
  };
}

export interface PriceFeedItem {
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
  isConfirmedByMe: boolean;
  isSavedByMe: boolean;
  product: ProductSummaryShape;
  business: BusinessSummary;
  author: AuthorSummary;
  competitorStores: CompetitorStoreSummary[];
  previewComment: PreviewCommentSummary | null;
}

export interface PaginatedPriceFeedResponse {
  items: PriceFeedItem[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface PriceReportDetailResponse {
  report: PriceFeedItem;
  comparisons: ProductComparisonItem[];
  comments: CommentNode[];
}

export interface ToggleConfirmResponse {
  isConfirmedByMe: boolean;
  confirmationsCount: number;
  badgeType: PriceBadgeType;
}

export interface ToggleSaveResponse {
  isSavedByMe: boolean;
}

const REPORT_INCLUDE = {
  product: {
    select: {
      id: true,
      name: true,
      normalizedName: true,
      brand: true,
      barcode: true,
      unitLabel: true,
      imageUrl: true,
      categoryId: true,
      category: {
        select: {
          id: true,
          slug: true,
          name: true,
          icon: true,
          sortOrder: true,
        },
      },
    },
  },
  business: {
    select: {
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
} satisfies Prisma.PriceReportInclude;

type ReportWithRelations = Prisma.PriceReportGetPayload<{
  include: typeof REPORT_INCLUDE;
}>;

@Injectable()
export class PriceReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly productsService: ProductsService,
    private readonly businessesService: BusinessesService,
    private readonly commentsService: CommentsService,
    @Optional() private readonly configService?: ConfigService,
    @Optional() private readonly notificationsService?: NotificationsService,
    @Optional() private readonly missionsService?: MissionsService,
  ) {}

  async findAll(
    query: GetPriceReportsQueryDto,
    userId: string | null,
  ): Promise<PaginatedPriceFeedResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.PriceReportWhereInput = {
      status: PriceReportStatus.ACTIVE,
    };

    if (
      query.category &&
      !['all', 'todos'].includes(query.category.toLowerCase())
    ) {
      where.product = isUuid(query.category)
        ? { categoryId: query.category }
        : { category: { slug: query.category.toLowerCase() } };
    }

    if (
      query.city &&
      !['all', 'todas', 'todos'].includes(query.city.toLowerCase())
    ) {
      where.business = {
        city: { contains: query.city, mode: 'insensitive' },
      };
    }

    if (query.q) {
      const normalizedQuery = normalizeText(query.q);
      const orConditions: Prisma.PriceReportWhereInput[] = [
        { product: { name: { contains: query.q, mode: 'insensitive' } } },
        { product: { brand: { contains: query.q, mode: 'insensitive' } } },
        { product: { barcode: { equals: query.q } } },
        { business: { name: { contains: query.q, mode: 'insensitive' } } },
        { notes: { contains: query.q, mode: 'insensitive' } },
      ];
      if (normalizedQuery) {
        orConditions.unshift({
          product: {
            normalizedName: { contains: normalizedQuery, mode: 'insensitive' },
          },
        });
      }
      where.OR = orConditions;
    }

    const [total, reports] = await Promise.all([
      this.prisma.priceReport.count({ where }),
      this.prisma.priceReport.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: REPORT_INCLUDE,
      }),
    ]);

    const items = await this.enrichReports(reports, userId);

    return {
      items,
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
    };
  }

  async findOne(
    id: string,
    userId: string | null,
  ): Promise<PriceReportDetailResponse> {
    const report = await this.prisma.priceReport.findUnique({
      where: { id },
      include: REPORT_INCLUDE,
    });
    if (!report) {
      throw new NotFoundException('Price report not found');
    }

    const [enrichedItems, comparisonData, comments] = await Promise.all([
      this.enrichReports([report], userId),
      this.productsService.getComparison(report.productId, userId),
      this.commentsService.getCommentTree(report.id, userId),
    ]);

    return {
      report: enrichedItems[0],
      comparisons: comparisonData.comparisons,
      comments,
    };
  }

  async create(
    dto: CreatePriceReportDto,
    userId: string,
  ): Promise<PriceFeedItem> {
    if (Boolean(dto.productId) === Boolean(dto.newProduct)) {
      throw new BadRequestException(
        'Provide either productId or newProduct, not both or neither',
      );
    }

    if (Boolean(dto.businessId) === Boolean(dto.newBusiness)) {
      throw new BadRequestException(
        'Provide either businessId or newBusiness, not both or neither',
      );
    }

    const defaultCurrency =
      this.configService?.get<string>('DEFAULT_CURRENCY')?.trim().toUpperCase() ||
      'USD';
    const currencyCode = dto.currencyCode ?? defaultCurrency;
    const expiresAtDate = dto.expiresAt ? new Date(dto.expiresAt) : null;

    const executeCreateTx = (businessSlugSuffix?: string) =>
      this.prisma.$transaction(async (tx) => {
      let resolvedProductId: string;
      if (dto.productId) {
        const existingProduct = await tx.product.findUnique({
          where: { id: dto.productId },
          select: { id: true },
        });
        if (!existingProduct) {
          throw new NotFoundException('Product not found');
        }
        resolvedProductId = existingProduct.id;
      } else {
        const createdProduct = await this.productsService.createInTx(
          tx,
          dto.newProduct!,
        );
        resolvedProductId = createdProduct.id;
      }

      let resolvedBusinessId: string;
      if (dto.businessId) {
        const existingBusiness = await tx.business.findUnique({
          where: { id: dto.businessId },
          select: { id: true },
        });
        if (!existingBusiness) {
          throw new NotFoundException('Business not found');
        }
        resolvedBusinessId = existingBusiness.id;
      } else {
        const createdBusiness = await this.businessesService.createInTx(
          tx,
          dto.newBusiness!,
          businessSlugSuffix,
        );
        resolvedBusinessId = createdBusiness.id;
      }

      const activeReports = await tx.priceReport.findMany({
        where: {
          productId: resolvedProductId,
          status: PriceReportStatus.ACTIVE,
        },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          businessId: true,
          price: true,
          badgeType: true,
          confirmationsCount: true,
          createdAt: true,
        },
      });

      const latestPerStore = this.deduplicateLatestPerStore(activeReports);
      const otherStoresLatest = latestPerStore.filter(
        (r) => r.businessId !== resolvedBusinessId,
      );
      const minOtherPrice =
        otherStoresLatest.length > 0
          ? Math.min(...otherStoresLatest.map((r) => toNumber(r.price)))
          : null;

      const isLowest = minOtherPrice === null || dto.price < minOtherPrice;

      let badgeType: PriceBadgeType = PriceBadgeType.NONE;
      if (isLowest) {
        badgeType = PriceBadgeType.LOWEST;
        await tx.priceReport.updateMany({
          where: {
            productId: resolvedProductId,
            status: PriceReportStatus.ACTIVE,
            badgeType: PriceBadgeType.LOWEST,
            confirmationsCount: { gte: VERIFIED_CONFIRMATION_THRESHOLD },
          },
          data: { badgeType: PriceBadgeType.VERIFIED },
        });
        await tx.priceReport.updateMany({
          where: {
            productId: resolvedProductId,
            status: PriceReportStatus.ACTIVE,
            badgeType: PriceBadgeType.LOWEST,
            confirmationsCount: { lt: VERIFIED_CONFIRMATION_THRESHOLD },
          },
          data: { badgeType: PriceBadgeType.NONE },
        });
      } else {
        if (expiresAtDate) {
          const nowMs = Date.now();
          const expiresMs = expiresAtDate.getTime();
          if (expiresMs > nowMs && expiresMs <= nowMs + TWENTY_FOUR_HOURS_MS) {
            badgeType = PriceBadgeType.ENDS_TODAY;
          }
        }

        const sameStoreHadLowest = activeReports.some(
          (r) =>
            r.businessId === resolvedBusinessId &&
            r.badgeType === PriceBadgeType.LOWEST,
        );
        if (sameStoreHadLowest) {
          await tx.priceReport.updateMany({
            where: {
              productId: resolvedProductId,
              businessId: resolvedBusinessId,
              status: PriceReportStatus.ACTIVE,
              badgeType: PriceBadgeType.LOWEST,
              confirmationsCount: { gte: VERIFIED_CONFIRMATION_THRESHOLD },
            },
            data: { badgeType: PriceBadgeType.VERIFIED },
          });
          await tx.priceReport.updateMany({
            where: {
              productId: resolvedProductId,
              businessId: resolvedBusinessId,
              status: PriceReportStatus.ACTIVE,
              badgeType: PriceBadgeType.LOWEST,
              confirmationsCount: { lt: VERIFIED_CONFIRMATION_THRESHOLD },
            },
            data: { badgeType: PriceBadgeType.NONE },
          });
        }

        const sameStorePrevious = latestPerStore.some(
          (r) => r.businessId === resolvedBusinessId,
        );
        const otherAlreadyLowest = otherStoresLatest.some(
          (r) => r.badgeType === PriceBadgeType.LOWEST,
        );
        if (
          sameStorePrevious &&
          !otherAlreadyLowest &&
          otherStoresLatest.length > 0
        ) {
          const sortedOthers = [...otherStoresLatest].sort((a, b) => {
            const priceDiff = toNumber(a.price) - toNumber(b.price);
            if (priceDiff !== 0) return priceDiff;
            if (b.confirmationsCount !== a.confirmationsCount) {
              return b.confirmationsCount - a.confirmationsCount;
            }
            return (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);
          });
          const cheapestOther = sortedOthers[0];
          if (
            cheapestOther &&
            cheapestOther.badgeType === PriceBadgeType.NONE
          ) {
            await tx.priceReport.update({
              where: { id: cheapestOther.id },
              data: { badgeType: PriceBadgeType.LOWEST },
            });
          }
        }
      }

      const discountPercent = calculateDiscountPercent(
        dto.price,
        dto.previousPrice,
      );

      const createdReport = await tx.priceReport.create({
        data: {
          productId: resolvedProductId,
          businessId: resolvedBusinessId,
          authorId: userId,
          price: dto.price,
          previousPrice: dto.previousPrice ?? null,
          currencyCode,
          discountPercent,
          proofImageUrl: dto.proofImageUrl ?? null,
          notes: dto.notes ?? null,
          status: PriceReportStatus.ACTIVE,
          badgeType,
          confirmationsCount: 0,
          commentsCount: 0,
          expiresAt: expiresAtDate,
        },
        include: REPORT_INCLUDE,
      });

      const savedDelta =
        dto.previousPrice !== undefined && dto.previousPrice > dto.price
          ? Number((dto.previousPrice - dto.price).toFixed(2))
          : 0;

      const updatedAuthor = await tx.user.update({
        where: { id: userId },
        data: {
          points: { increment: POINTS_PER_PRICE_REPORT },
          ...(savedDelta > 0
            ? { estimatedSaved: { increment: savedDelta } }
            : {}),
        },
        select: { id: true, points: true, level: true },
      });

      const nextLevel = calculateUserLevel(updatedAuthor.points);
      if (nextLevel !== updatedAuthor.level) {
        await tx.user.update({
          where: { id: userId },
          data: { level: nextLevel },
        });
      }

      return this.serializeFeedItem(createdReport, {
        isConfirmedByMe: false,
        isSavedByMe: false,
        competitorStores: [],
        previewComment: null,
      });
    });

    let created: PriceFeedItem;
    try {
      created = await executeCreateTx();
    } catch (error) {
      if (
        dto.newBusiness &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const fallbackSuffix = `${Date.now().toString(36).slice(-5)}-${Math.random().toString(36).slice(2, 6)}`;
        created = await executeCreateTx(fallbackSuffix);
      } else {
        throw error;
      }
    }

    if (this.notificationsService) {
      void this.notificationsService
        .notifyPriceAlertMatches({
          productId: created.product.id,
          productName: created.product.name,
          businessId: created.business.id,
          businessName: created.business.name,
          price: created.price,
          currencyCode: created.currencyCode,
          authorId: userId,
        })
        .catch(() => {});
    }

    if (this.missionsService) {
      void this.missionsService.syncUserMissions(userId).catch(() => {});
    }

    return created;
  }

  async toggleConfirm(
    id: string,
    userId: string,
  ): Promise<ToggleConfirmResponse> {
    const result = await this.runToggleWithRetry(() =>
      this.prisma.$transaction(async (tx) => {
        const report = await tx.priceReport.findUnique({
          where: { id },
          select: {
            id: true,
            productId: true,
            badgeType: true,
          },
        });
        if (!report) {
          throw new NotFoundException('Price report not found');
        }

        const existing = await tx.priceConfirmation.findUnique({
          where: {
            priceReportId_userId: {
              priceReportId: id,
              userId,
            },
          },
          select: { id: true },
        });

        let isConfirmedByMe = false;
        if (existing) {
          await tx.priceConfirmation.delete({ where: { id: existing.id } });
          isConfirmedByMe = false;
        } else {
          await tx.priceConfirmation.create({
            data: { priceReportId: id, userId },
          });
          isConfirmedByMe = true;
        }

        const confirmationsCount = await tx.priceConfirmation.count({
          where: { priceReportId: id },
        });

        let nextBadgeType = report.badgeType;
        if (confirmationsCount >= VERIFIED_CONFIRMATION_THRESHOLD) {
          if (report.badgeType !== PriceBadgeType.ENDS_TODAY) {
            nextBadgeType = PriceBadgeType.VERIFIED;
          }
        } else if (report.badgeType === PriceBadgeType.VERIFIED) {
          const activeReports = await tx.priceReport.findMany({
            where: {
              productId: report.productId,
              status: PriceReportStatus.ACTIVE,
            },
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              businessId: true,
              price: true,
              confirmationsCount: true,
              createdAt: true,
            },
          });
          const latestPerStore = this.deduplicateLatestPerStore(
            activeReports.map((item) =>
              item.id === id ? { ...item, confirmationsCount } : item,
            ),
          );
          const sortedLatest = [...latestPerStore].sort((a, b) => {
            const priceDiff = toNumber(a.price) - toNumber(b.price);
            if (priceDiff !== 0) return priceDiff;
            if (b.confirmationsCount !== a.confirmationsCount) {
              return b.confirmationsCount - a.confirmationsCount;
            }
            return (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);
          });
          nextBadgeType =
            sortedLatest[0]?.id === report.id
              ? PriceBadgeType.LOWEST
              : PriceBadgeType.NONE;
        }

        await tx.priceReport.update({
          where: { id },
          data: {
            confirmationsCount,
            badgeType: nextBadgeType,
          },
        });

        return {
          isConfirmedByMe,
          confirmationsCount,
          badgeType: nextBadgeType,
        };
      }),
    );

    if (this.missionsService) {
      void this.missionsService.syncUserMissions(userId).catch(() => {});
    }

    return result;
  }

  async toggleSave(id: string, userId: string): Promise<ToggleSaveResponse> {
    return this.runToggleWithRetry(() =>
      this.prisma.$transaction(async (tx) => {
        const report = await tx.priceReport.findUnique({
          where: { id },
          select: { id: true },
        });
        if (!report) {
          throw new NotFoundException('Price report not found');
        }

        const existing = await tx.savedPriceReport.findUnique({
          where: {
            priceReportId_userId: {
              priceReportId: id,
              userId,
            },
          },
          select: { id: true },
        });

        let isSavedByMe = false;
        if (existing) {
          await tx.savedPriceReport.delete({ where: { id: existing.id } });
          isSavedByMe = false;
        } else {
          await tx.savedPriceReport.create({
            data: { priceReportId: id, userId },
          });
          isSavedByMe = true;
        }

        return { isSavedByMe };
      }),
    );
  }

  private async runToggleWithRetry<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return fn();
      }
      throw error;
    }
  }

  private deduplicateLatestPerStore<
    T extends { businessId: string; createdAt?: Date },
  >(reports: T[]): T[] {
    const latestByStore = new Map<string, T>();
    for (const item of reports) {
      const existing = latestByStore.get(item.businessId);
      if (!existing) {
        latestByStore.set(item.businessId, item);
      } else if (
        item.createdAt &&
        existing.createdAt &&
        item.createdAt.getTime() > existing.createdAt.getTime()
      ) {
        latestByStore.set(item.businessId, item);
      }
    }
    return Array.from(latestByStore.values());
  }

  private async enrichReports(
    reports: ReportWithRelations[],
    userId: string | null,
  ): Promise<PriceFeedItem[]> {
    if (reports.length === 0) {
      return [];
    }

    const reportIds = reports.map((r) => r.id);
    const productIds = Array.from(new Set(reports.map((r) => r.productId)));

    const [
      competitorCandidates,
      previewCommentCandidates,
      confirmations,
      saves,
    ] = await Promise.all([
      this.prisma.priceReport.findMany({
        where: {
          productId: { in: productIds },
          status: PriceReportStatus.ACTIVE,
        },
        orderBy: { createdAt: 'desc' },
        select: {
          productId: true,
          businessId: true,
          price: true,
          currencyCode: true,
          createdAt: true,
          business: {
            select: {
              id: true,
              name: true,
            },
          },
        },
      }),
      this.prisma.comment.findMany({
        where: {
          priceReportId: { in: reportIds },
          parentId: null,
        },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          priceReportId: true,
          body: true,
          createdAt: true,
          author: {
            select: {
              id: true,
              displayName: true,
              initials: true,
              avatarUrl: true,
            },
          },
        },
      }),
      userId
        ? this.prisma.priceConfirmation.findMany({
            where: { userId, priceReportId: { in: reportIds } },
            select: { priceReportId: true },
          })
        : Promise.resolve([]),
      userId
        ? this.prisma.savedPriceReport.findMany({
            where: { userId, priceReportId: { in: reportIds } },
            select: { priceReportId: true },
          })
        : Promise.resolve([]),
    ]);

    const confirmedSet = new Set(confirmations.map((c) => c.priceReportId));
    const savedSet = new Set(saves.map((s) => s.priceReportId));

    const previewMap = new Map<string, PreviewCommentSummary>();
    for (const comment of previewCommentCandidates) {
      if (!previewMap.has(comment.priceReportId)) {
        previewMap.set(comment.priceReportId, {
          id: comment.id,
          body: comment.body,
          createdAt: comment.createdAt,
          author: comment.author,
        });
      }
    }

    const groupedByProduct = new Map<
      string,
      Array<(typeof competitorCandidates)[number]>
    >();
    for (const candidate of competitorCandidates) {
      const list = groupedByProduct.get(candidate.productId);
      if (list) {
        list.push(candidate);
      } else {
        groupedByProduct.set(candidate.productId, [candidate]);
      }
    }

    const latestByProduct = new Map<
      string,
      Array<(typeof competitorCandidates)[number]>
    >();
    for (const [productId, list] of groupedByProduct.entries()) {
      const deduped = this.deduplicateLatestPerStore(list).sort((a, b) => {
        const priceDiff = toNumber(a.price) - toNumber(b.price);
        if (priceDiff !== 0) {
          return priceDiff;
        }
        return (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);
      });
      latestByProduct.set(productId, deduped);
    }

    return reports.map((report) => {
      const productCompetitors = latestByProduct.get(report.productId) ?? [];
      const competitorStores: CompetitorStoreSummary[] = productCompetitors
        .filter((candidate) => candidate.businessId !== report.businessId)
        .slice(0, 2)
        .map((candidate) => ({
          businessId: candidate.businessId,
          businessName: candidate.business.name,
          price: toNumber(candidate.price),
          currencyCode: candidate.currencyCode,
        }));

      return this.serializeFeedItem(report, {
        isConfirmedByMe: confirmedSet.has(report.id),
        isSavedByMe: savedSet.has(report.id),
        competitorStores,
        previewComment: previewMap.get(report.id) ?? null,
      });
    });
  }

  async updateStatus(
    reportId: string,
    userId: string,
    status: PriceReportStatus,
  ): Promise<{ id: string; status: PriceReportStatus }> {
    const report = await this.prisma.priceReport.findUnique({
      where: { id: reportId },
      include: { business: { select: { ownerId: true } } },
    });
    if (!report) {
      throw new NotFoundException('Price report not found');
    }
    if (report.authorId !== userId && report.business.ownerId !== userId) {
      throw new BadRequestException('No tienes permiso para modificar esta publicación');
    }

    const updated = await this.prisma.priceReport.update({
      where: { id: reportId },
      data: { status },
      select: { id: true, status: true },
    });
    return updated;
  }

  async deleteReport(
    reportId: string,
    userId: string,
  ): Promise<{ deleted: true; id: string }> {
    const report = await this.prisma.priceReport.findUnique({
      where: { id: reportId },
      include: { business: { select: { ownerId: true } } },
    });
    if (!report) {
      throw new NotFoundException('Price report not found');
    }
    if (report.authorId !== userId && report.business.ownerId !== userId) {
      throw new BadRequestException('No tienes permiso para eliminar esta publicación');
    }

    await this.prisma.priceReport.delete({ where: { id: reportId } });
    return { deleted: true, id: reportId };
  }

  private serializeFeedItem(
    report: ReportWithRelations,
    extras: {
      isConfirmedByMe: boolean;
      isSavedByMe: boolean;
      competitorStores: CompetitorStoreSummary[];
      previewComment: PreviewCommentSummary | null;
    },
  ): PriceFeedItem {
    return {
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
      isConfirmedByMe: extras.isConfirmedByMe,
      isSavedByMe: extras.isSavedByMe,
      product: report.product,
      business: serializeBusinessSummary(report.business),
      author: serializeAuthorSummary(report.author),
      competitorStores: extras.competitorStores,
      previewComment: extras.previewComment,
    };
  }
}
