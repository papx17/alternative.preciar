import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PriceBadgeType, PriceReportStatus, Prisma } from '@prisma/client';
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
import { CreateProductDto } from './dto/create-product.dto';
import { SearchProductsQueryDto } from './dto/search-products-query.dto';

export interface ProductSearchItem extends ProductSummaryShape {
  minPrice: number | null;
  avgPrice: number | null;
  storesCount: number;
}

export interface ProductComparisonItem {
  priceReportId: string;
  business: BusinessSummary;
  author: AuthorSummary;
  price: number;
  previousPrice: number | null;
  currencyCode: string;
  discountPercent: number | null;
  badgeType: PriceBadgeType;
  confirmationsCount: number;
  commentsCount: number;
  proofImageUrl: string | null;
  notes: string | null;
  diffFromLowest: number;
  createdAt: Date;
  isConfirmedByMe: boolean;
  isSavedByMe: boolean;
}

export interface FeaturedComparisonReport {
  id: string;
  priceReportId: string;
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
}

export interface ProductComparisonResponse {
  product: ProductSummaryShape;
  featuredReport: FeaturedComparisonReport | null;
  comparisons: ProductComparisonItem[];
  comments: CommentNode[];
}

const PRODUCT_SELECT = {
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
} satisfies Prisma.ProductSelect;

const BUSINESS_SUMMARY_SELECT = {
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
} satisfies Prisma.BusinessSelect;

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly commentsService: CommentsService,
  ) {}

  async findAll(query: SearchProductsQueryDto): Promise<ProductSearchItem[]> {
    const where: Prisma.ProductWhereInput = {};

    if (query.barcode) {
      where.barcode = query.barcode;
    }

    if (
      query.category &&
      !['all', 'todos'].includes(query.category.toLowerCase())
    ) {
      if (isUuid(query.category)) {
        where.categoryId = query.category;
      } else {
        where.category = { slug: query.category.toLowerCase() };
      }
    }

    if (query.q) {
      const normalizedQuery = normalizeText(query.q);
      const orConditions: Prisma.ProductWhereInput[] = [
        { name: { contains: query.q, mode: 'insensitive' } },
        { brand: { contains: query.q, mode: 'insensitive' } },
        { barcode: { equals: query.q } },
      ];
      if (normalizedQuery) {
        orConditions.unshift({
          normalizedName: { contains: normalizedQuery, mode: 'insensitive' },
        });
      }
      where.OR = orConditions;
    }

    const products = await this.prisma.product.findMany({
      where,
      select: {
        ...PRODUCT_SELECT,
        priceReports: {
          where: { status: PriceReportStatus.ACTIVE },
          orderBy: { createdAt: 'desc' },
          select: {
            businessId: true,
            price: true,
          },
        },
      },
    });

    const items: ProductSearchItem[] = products.map((product) => {
      const seenBusinesses = new Set<string>();
      const latestPrices: number[] = [];

      for (const report of product.priceReports) {
        if (!seenBusinesses.has(report.businessId)) {
          seenBusinesses.add(report.businessId);
          latestPrices.push(toNumber(report.price));
        }
      }

      const storesCount = latestPrices.length;
      const minPrice = storesCount > 0 ? Math.min(...latestPrices) : null;
      const avgPrice =
        storesCount > 0
          ? Number(
              (
                latestPrices.reduce((acc, value) => acc + value, 0) /
                storesCount
              ).toFixed(2),
            )
          : null;

      return {
        id: product.id,
        name: product.name,
        normalizedName: product.normalizedName,
        brand: product.brand,
        barcode: product.barcode,
        unitLabel: product.unitLabel,
        imageUrl: product.imageUrl,
        categoryId: product.categoryId,
        category: product.category,
        minPrice,
        avgPrice,
        storesCount,
      };
    });

    items.sort((a, b) => {
      if (b.storesCount !== a.storesCount) {
        return b.storesCount - a.storesCount;
      }
      return a.name.localeCompare(b.name);
    });

    return items;
  }

  async create(dto: CreateProductDto): Promise<ProductSummaryShape> {
    return this.createInTx(this.prisma, dto);
  }

  async createInTx(
    db: Prisma.TransactionClient | PrismaService,
    dto: CreateProductDto,
  ): Promise<ProductSummaryShape> {
    const category = await db.category.findUnique({
      where: { id: dto.categoryId },
      select: { id: true },
    });
    if (!category) {
      throw new NotFoundException('Category not found');
    }

    if (dto.barcode) {
      const existingBarcode = await db.product.findUnique({
        where: { barcode: dto.barcode },
        select: { id: true },
      });
      if (existingBarcode) {
        throw new ConflictException(
          'A product with this barcode already exists',
        );
      }
    }

    const normalizedName = normalizeText(dto.name);

    try {
      return await db.product.create({
        data: {
          name: dto.name,
          normalizedName,
          brand: dto.brand ?? null,
          barcode: dto.barcode ?? null,
          unitLabel: dto.unitLabel ?? null,
          imageUrl: dto.imageUrl ?? null,
          categoryId: dto.categoryId,
        },
        select: PRODUCT_SELECT,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'A product with this barcode already exists',
        );
      }
      throw error;
    }
  }

  async getComparison(
    productId: string,
    userId: string | null,
  ): Promise<ProductComparisonResponse> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: PRODUCT_SELECT,
    });
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const activeReports = await this.prisma.priceReport.findMany({
      where: {
        productId,
        status: PriceReportStatus.ACTIVE,
      },
      orderBy: [{ createdAt: 'desc' }],
      select: {
        id: true,
        productId: true,
        businessId: true,
        authorId: true,
        price: true,
        previousPrice: true,
        currencyCode: true,
        discountPercent: true,
        proofImageUrl: true,
        notes: true,
        status: true,
        badgeType: true,
        confirmationsCount: true,
        commentsCount: true,
        expiresAt: true,
        createdAt: true,
        updatedAt: true,
        business: { select: BUSINESS_SUMMARY_SELECT },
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

    const latestPerStoreMap = new Map<string, (typeof activeReports)[number]>();
    for (const report of activeReports) {
      if (!latestPerStoreMap.has(report.businessId)) {
        latestPerStoreMap.set(report.businessId, report);
      }
    }

    const sortedReports = Array.from(latestPerStoreMap.values()).sort(
      (a, b) => {
        const priceDiff = toNumber(a.price) - toNumber(b.price);
        if (priceDiff !== 0) {
          return priceDiff;
        }
        if (b.confirmationsCount !== a.confirmationsCount) {
          return b.confirmationsCount - a.confirmationsCount;
        }
        return b.createdAt.getTime() - a.createdAt.getTime();
      },
    );

    let confirmedIds = new Set<string>();
    let savedIds = new Set<string>();
    if (userId && sortedReports.length > 0) {
      const reportIds = sortedReports.map((report) => report.id);
      const [confirmations, saves] = await Promise.all([
        this.prisma.priceConfirmation.findMany({
          where: { userId, priceReportId: { in: reportIds } },
          select: { priceReportId: true },
        }),
        this.prisma.savedPriceReport.findMany({
          where: { userId, priceReportId: { in: reportIds } },
          select: { priceReportId: true },
        }),
      ]);
      confirmedIds = new Set(confirmations.map((c) => c.priceReportId));
      savedIds = new Set(saves.map((s) => s.priceReportId));
    }

    const lowestPrice =
      sortedReports.length > 0 ? toNumber(sortedReports[0].price) : 0;

    const comparisons: ProductComparisonItem[] = sortedReports.map((report) => {
      const numericPrice = toNumber(report.price);
      return {
        priceReportId: report.id,
        business: serializeBusinessSummary(report.business),
        author: serializeAuthorSummary(report.author),
        price: numericPrice,
        previousPrice: toNullableNumber(report.previousPrice),
        currencyCode: report.currencyCode,
        discountPercent: report.discountPercent,
        badgeType: report.badgeType,
        confirmationsCount: report.confirmationsCount,
        commentsCount: report.commentsCount,
        proofImageUrl: report.proofImageUrl,
        notes: report.notes,
        diffFromLowest: Number((numericPrice - lowestPrice).toFixed(2)),
        createdAt: report.createdAt,
        isConfirmedByMe: confirmedIds.has(report.id),
        isSavedByMe: savedIds.has(report.id),
      };
    });

    let featuredReport: FeaturedComparisonReport | null = null;
    let comments: CommentNode[] = [];

    if (sortedReports.length > 0 && comparisons.length > 0) {
      const firstRaw = sortedReports[0];
      const firstComp = comparisons[0];
      featuredReport = {
        id: firstComp.priceReportId,
        priceReportId: firstComp.priceReportId,
        productId: firstRaw.productId,
        businessId: firstRaw.businessId,
        authorId: firstRaw.authorId,
        price: firstComp.price,
        previousPrice: firstComp.previousPrice,
        currencyCode: firstComp.currencyCode,
        discountPercent: firstComp.discountPercent,
        proofImageUrl: firstComp.proofImageUrl,
        notes: firstComp.notes,
        status: firstRaw.status,
        badgeType: firstComp.badgeType,
        confirmationsCount: firstComp.confirmationsCount,
        commentsCount: firstComp.commentsCount,
        expiresAt: firstRaw.expiresAt,
        createdAt: firstRaw.createdAt,
        updatedAt: firstRaw.updatedAt,
        isConfirmedByMe: firstComp.isConfirmedByMe,
        isSavedByMe: firstComp.isSavedByMe,
        product,
        business: firstComp.business,
        author: firstComp.author,
      };

      comments = await this.commentsService.getCommentTree(
        featuredReport.priceReportId,
        userId,
      );
    }

    return {
      product,
      featuredReport,
      comparisons,
      comments,
    };
  }
}
