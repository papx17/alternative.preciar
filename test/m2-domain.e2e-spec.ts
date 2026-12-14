import { INestApplication } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test, TestingModule } from '@nestjs/testing';
import {
  PriceBadgeType,
  PriceReportStatus,
  Prisma,
  UserRole,
} from '@prisma/client';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

function matchStringFilter(
  value: string | null | undefined,
  filter?: string | { contains?: string; equals?: string },
): boolean {
  if (!filter) return true;
  if (typeof filter === 'string') {
    return value === filter;
  }
  if (filter.equals !== undefined) {
    return value === filter.equals;
  }
  if (filter.contains !== undefined) {
    return (value ?? '').toLowerCase().includes(filter.contains.toLowerCase());
  }
  return true;
}

function toNumeric(val: unknown): number {
  if (val instanceof Prisma.Decimal) {
    return val.toNumber();
  }
  return Number(val ?? 0);
}

function createDomainStatefulPrismaMock() {
  const categories = [
    {
      id: '11111111-1111-4111-8111-111111111101',
      slug: 'mercancia',
      name: 'Mercancía',
      icon: 'inventory_2',
      sortOrder: 1,
    },
    {
      id: '11111111-1111-4111-8111-111111111102',
      slug: 'viveres',
      name: 'Víveres',
      icon: 'shopping_basket',
      sortOrder: 2,
    },
    {
      id: '11111111-1111-4111-8111-111111111103',
      slug: 'servicios',
      name: 'Servicios',
      icon: 'build',
      sortOrder: 3,
    },
    {
      id: '11111111-1111-4111-8111-111111111104',
      slug: 'productos',
      name: 'Productos',
      icon: 'devices',
      sortOrder: 4,
    },
  ];

  const users = [
    {
      id: '22222222-2222-4222-8222-222222222201',
      displayName: 'Laura M.',
      initials: 'LM',
      email: 'laura.demo@preciar.app',
      avatarUrl: null,
      city: 'Madrid',
      neighborhood: 'Chamberí',
      role: UserRole.USER,
      level: 4,
      points: 1240,
      estimatedSaved: new Prisma.Decimal('312.00'),
      locale: 'es',
      currencyCode: 'USD',
      isDemo: true,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    },
    {
      id: '22222222-2222-4222-8222-222222222202',
      displayName: 'Carlos R.',
      initials: 'CR',
      email: 'carlos.demo@preciar.app',
      avatarUrl: null,
      city: 'Madrid',
      neighborhood: 'Centro',
      role: UserRole.USER,
      level: 3,
      points: 780,
      estimatedSaved: new Prisma.Decimal('185.50'),
      locale: 'es',
      currencyCode: 'USD',
      isDemo: true,
      createdAt: new Date('2026-01-02T00:00:00Z'),
      updatedAt: new Date('2026-01-02T00:00:00Z'),
    },
    {
      id: '22222222-2222-4222-8222-222222222203',
      displayName: 'Elena V.',
      initials: 'EV',
      email: 'elena.demo@preciar.app',
      avatarUrl: null,
      city: 'Madrid',
      neighborhood: 'Pío XII',
      role: UserRole.USER,
      level: 1,
      points: 120,
      estimatedSaved: new Prisma.Decimal('42.00'),
      locale: 'es',
      currencyCode: 'USD',
      isDemo: true,
      createdAt: new Date('2026-01-03T00:00:00Z'),
      updatedAt: new Date('2026-01-03T00:00:00Z'),
    },
  ];

  const businesses: Array<{
    id: string;
    name: string;
    slug: string;
    description: string | null;
    categoryId: string | null;
    city: string;
    neighborhood: string | null;
    address: string | null;
    isOnline: boolean;
    isVerified: boolean;
    avatarUrl: string | null;
    coverUrl: string | null;
    hasDelivery: boolean;
    freeDeliveryAlways: boolean;
    freeDeliveryThreshold: Prisma.Decimal | null;
    deliveryFee: Prisma.Decimal | null;
    responseTimeLabel: string | null;
    ratingAvg: Prisma.Decimal;
    reviewCount: number;
    createdAt: Date;
    updatedAt: Date;
  }> = [
    {
      id: '33333333-3333-4333-8333-333333333301',
      name: 'Mercado San Antón Express',
      slug: 'mercado-san-anton-express',
      description: 'Mercado fresco',
      categoryId: categories[1].id,
      city: 'Madrid',
      neighborhood: 'Centro',
      address: 'Calle Augusto Figueroa 24',
      isOnline: false,
      isVerified: true,
      avatarUrl: null,
      coverUrl: null,
      hasDelivery: true,
      freeDeliveryAlways: true,
      freeDeliveryThreshold: null,
      deliveryFee: new Prisma.Decimal('0.00'),
      responseTimeLabel: '15 min',
      ratingAvg: new Prisma.Decimal('4.90'),
      reviewCount: 2,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    },
    {
      id: '33333333-3333-4333-8333-333333333302',
      name: 'Mercadona Chamberí',
      slug: 'mercadona-chamberi',
      description: 'Supermercado de barrio',
      categoryId: categories[1].id,
      city: 'Madrid',
      neighborhood: 'Chamberí',
      address: 'Calle Santa Engracia 80',
      isOnline: false,
      isVerified: true,
      avatarUrl: null,
      coverUrl: null,
      hasDelivery: true,
      freeDeliveryAlways: false,
      freeDeliveryThreshold: new Prisma.Decimal('50.00'),
      deliveryFee: new Prisma.Decimal('3.90'),
      responseTimeLabel: '30 min',
      ratingAvg: new Prisma.Decimal('4.50'),
      reviewCount: 1,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    },
    {
      id: '33333333-3333-4333-8333-333333333303',
      name: 'Carrefour Hortaleza',
      slug: 'carrefour-hortaleza',
      description: 'Hipermercado',
      categoryId: categories[1].id,
      city: 'Barcelona',
      neighborhood: 'Eixample',
      address: null,
      isOnline: false,
      isVerified: true,
      avatarUrl: null,
      coverUrl: null,
      hasDelivery: false,
      freeDeliveryAlways: false,
      freeDeliveryThreshold: null,
      deliveryFee: null,
      responseTimeLabel: null,
      ratingAvg: new Prisma.Decimal('4.00'),
      reviewCount: 3,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    },
  ];

  const products: Array<{
    id: string;
    name: string;
    normalizedName: string;
    brand: string | null;
    barcode: string | null;
    unitLabel: string | null;
    imageUrl: string | null;
    categoryId: string;
    createdAt: Date;
    updatedAt: Date;
  }> = [
    {
      id: '44444444-4444-4444-8444-444444444401',
      name: 'Aceite de oliva virgen extra Carbonell 1L',
      normalizedName: 'aceite de oliva virgen extra carbonell 1l',
      brand: 'Carbonell',
      barcode: '8410010200015',
      unitLabel: '1L',
      imageUrl: null,
      categoryId: categories[1].id,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    },
    {
      id: '44444444-4444-4444-8444-444444444402',
      name: 'Auriculares inalámbricos Sony WH-1000XM5',
      normalizedName: 'auriculares inalambricos sony wh-1000xm5',
      brand: 'Sony',
      barcode: '4548736132580',
      unitLabel: '1 ud',
      imageUrl: null,
      categoryId: categories[3].id,
      createdAt: new Date('2026-01-02T00:00:00Z'),
      updatedAt: new Date('2026-01-02T00:00:00Z'),
    },
  ];

  const priceReports: Array<{
    id: string;
    productId: string;
    businessId: string;
    authorId: string;
    price: Prisma.Decimal;
    previousPrice: Prisma.Decimal | null;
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
  }> = [
    {
      id: '55555555-5555-4555-8555-555555555501',
      productId: products[0].id,
      businessId: businesses[1].id,
      authorId: users[0].id,
      price: new Prisma.Decimal('6.45'),
      previousPrice: new Prisma.Decimal('8.90'),
      currencyCode: 'USD',
      discountPercent: 28,
      proofImageUrl: null,
      notes: 'Pasillo 4',
      status: PriceReportStatus.ACTIVE,
      badgeType: PriceBadgeType.LOWEST,
      confirmationsCount: 2,
      commentsCount: 1,
      expiresAt: null,
      createdAt: new Date('2026-01-05T00:00:00Z'),
      updatedAt: new Date('2026-01-05T00:00:00Z'),
    },
    {
      id: '55555555-5555-4555-8555-555555555502',
      productId: products[0].id,
      businessId: businesses[0].id,
      authorId: users[1].id,
      price: new Prisma.Decimal('6.95'),
      previousPrice: new Prisma.Decimal('8.90'),
      currencyCode: 'USD',
      discountPercent: 22,
      proofImageUrl: null,
      notes: 'Oferta de la semana',
      status: PriceReportStatus.ACTIVE,
      badgeType: PriceBadgeType.NONE,
      confirmationsCount: 1,
      commentsCount: 0,
      expiresAt: null,
      createdAt: new Date('2026-01-04T00:00:00Z'),
      updatedAt: new Date('2026-01-04T00:00:00Z'),
    },
    {
      id: '55555555-5555-4555-8555-555555555503',
      productId: products[0].id,
      businessId: businesses[2].id,
      authorId: users[1].id,
      price: new Prisma.Decimal('7.50'),
      previousPrice: null,
      currencyCode: 'USD',
      discountPercent: null,
      proofImageUrl: null,
      notes: null,
      status: PriceReportStatus.ACTIVE,
      badgeType: PriceBadgeType.NONE,
      confirmationsCount: 0,
      commentsCount: 0,
      expiresAt: null,
      createdAt: new Date('2026-01-03T00:00:00Z'),
      updatedAt: new Date('2026-01-03T00:00:00Z'),
    },
  ];

  const priceConfirmations: Array<{
    id: string;
    priceReportId: string;
    userId: string;
    createdAt: Date;
  }> = [
    {
      id: '77777777-7777-4777-8777-777777777701',
      priceReportId: priceReports[0].id,
      userId: users[1].id,
      createdAt: new Date('2026-01-05T01:00:00Z'),
    },
    {
      id: '77777777-7777-4777-8777-777777777702',
      priceReportId: priceReports[0].id,
      userId: users[2].id,
      createdAt: new Date('2026-01-05T02:00:00Z'),
    },
  ];

  const savedPriceReports: Array<{
    id: string;
    priceReportId: string;
    userId: string;
    createdAt: Date;
  }> = [];

  const comments: Array<{
    id: string;
    priceReportId: string;
    authorId: string;
    parentId: string | null;
    body: string;
    likesCount: number;
    createdAt: Date;
  }> = [
    {
      id: '66666666-6666-4666-8666-666666666601',
      priceReportId: priceReports[0].id,
      authorId: users[0].id,
      parentId: null,
      body: 'Confirmado hoy en pasillo 4.',
      likesCount: 0,
      createdAt: new Date('2026-01-05T03:00:00Z'),
    },
  ];

  const commentLikes: Array<{
    id: string;
    commentId: string;
    userId: string;
    createdAt: Date;
  }> = [];

  const businessReviews: Array<{
    id: string;
    businessId: string;
    authorId: string;
    rating: number;
    comment: string;
    isVerifiedPurchase: boolean;
    createdAt: Date;
  }> = [
    {
      id: '99999999-9999-4999-8999-999999999901',
      businessId: businesses[1].id,
      authorId: users[0].id,
      rating: 4,
      comment: 'Buen surtido y precios claros.',
      isVerifiedPurchase: true,
      createdAt: new Date('2026-01-04T00:00:00Z'),
    },
  ];

  const hydrateBusiness = (b: (typeof businesses)[number]) => ({
    ...b,
    category: categories.find((c) => c.id === b.categoryId) ?? null,
  });

  const hydrateProduct = (p: (typeof products)[number]) => ({
    ...p,
    category: categories.find((c) => c.id === p.categoryId)!,
  });

  const hydrateReport = (r: (typeof priceReports)[number]) => {
    const product = products.find((p) => p.id === r.productId)!;
    const business = businesses.find((b) => b.id === r.businessId)!;
    const author = users.find((u) => u.id === r.authorId)!;
    return {
      ...r,
      product: hydrateProduct(product),
      business: hydrateBusiness(business),
      author: {
        id: author.id,
        displayName: author.displayName,
        initials: author.initials,
        avatarUrl: author.avatarUrl,
        level: author.level,
      },
    };
  };

  const filterReports = (where?: Record<string, any>) => {
    return priceReports.filter((r) => {
      if (!where) return true;
      if (where.status && r.status !== where.status) return false;
      if (where.authorId && r.authorId !== where.authorId) return false;
      if (where.businessId && r.businessId !== where.businessId) return false;
      if (where.productId) {
        if (typeof where.productId === 'string' && r.productId !== where.productId) {
          return false;
        }
        if (where.productId.in && !where.productId.in.includes(r.productId)) {
          return false;
        }
      }
      if (where.badgeType && r.badgeType !== where.badgeType) return false;
      if (where.confirmationsCount?.gte !== undefined && r.confirmationsCount < where.confirmationsCount.gte) {
        return false;
      }
      if (where.confirmationsCount?.lt !== undefined && r.confirmationsCount >= where.confirmationsCount.lt) {
        return false;
      }

      const prod = products.find((p) => p.id === r.productId)!;
      const cat = categories.find((c) => c.id === prod.categoryId)!;
      const biz = businesses.find((b) => b.id === r.businessId)!;

      if (where.product?.categoryId && prod.categoryId !== where.product.categoryId) {
        return false;
      }
      if (where.product?.category?.slug && cat.slug !== where.product.category.slug) {
        return false;
      }
      if (where.business?.city && !matchStringFilter(biz.city, where.business.city)) {
        return false;
      }
      if (where.OR && Array.isArray(where.OR)) {
        const matched = where.OR.some((cond: Record<string, any>) => {
          if (cond.product?.normalizedName) {
            return matchStringFilter(prod.normalizedName, cond.product.normalizedName);
          }
          if (cond.product?.name) {
            return matchStringFilter(prod.name, cond.product.name);
          }
          if (cond.product?.brand) {
            return matchStringFilter(prod.brand, cond.brand ?? cond.product.brand);
          }
          if (cond.product?.barcode) {
            return matchStringFilter(prod.barcode, cond.product.barcode);
          }
          if (cond.business?.name) {
            return matchStringFilter(biz.name, cond.business.name);
          }
          if (cond.notes) {
            return matchStringFilter(r.notes, cond.notes);
          }
          return false;
        });
        if (!matched) return false;
      }
      return true;
    });
  };

  const sortReports = (
    list: (typeof priceReports)[number][],
    orderBy?: Record<string, 'asc' | 'desc'> | Array<Record<string, 'asc' | 'desc'>>,
  ) => {
    const orders = Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : [];
    return [...list].sort((a, b) => {
      for (const ord of orders) {
        if (ord.price) {
          const diff = toNumeric(a.price) - toNumeric(b.price);
          if (diff !== 0) return ord.price === 'asc' ? diff : -diff;
        }
        if (ord.createdAt) {
          const diff = a.createdAt.getTime() - b.createdAt.getTime();
          if (diff !== 0) return ord.createdAt === 'asc' ? diff : -diff;
        }
      }
      return 0;
    });
  };

  const client: Record<string, any> = {
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn(client),
    ),
    category: {
      findMany: jest.fn(async () =>
        [...categories].sort((a, b) => a.sortOrder - b.sortOrder),
      ),
      findUnique: jest.fn(async ({ where }: { where: { id?: string; slug?: string } }) =>
        categories.find(
          (c) =>
            (where.id !== undefined && c.id === where.id) ||
            (where.slug !== undefined && c.slug === where.slug),
        ) ?? null,
      ),
    },
    user: {
      findMany: jest.fn(async ({ where }: { where?: { isDemo?: boolean } }) =>
        where?.isDemo !== undefined
          ? users.filter((u) => u.isDemo === where.isDemo)
          : users,
      ),
      findFirst: jest.fn(async ({ where }: { where?: { id?: string; isDemo?: boolean } }) =>
        users.find(
          (u) =>
            (where?.id === undefined || u.id === where.id) &&
            (where?.isDemo === undefined || u.isDemo === where.isDemo),
        ) ?? null,
      ),
      findUnique: jest.fn(async ({ where }: { where: { id: string } }) =>
        users.find((u) => u.id === where.id) ?? null,
      ),
      update: jest.fn(async ({ where, data }: { where: { id: string }; data: Record<string, any> }) => {
        const user = users.find((u) => u.id === where.id);
        if (!user) throw new Error('User not found');
        for (const [key, val] of Object.entries(data)) {
          if (val && typeof val === 'object' && 'increment' in val) {
            if (key === 'estimatedSaved') {
              user.estimatedSaved = new Prisma.Decimal(
                toNumeric(user.estimatedSaved) + Number(val.increment),
              );
            } else {
              (user as Record<string, any>)[key] =
                Number((user as Record<string, any>)[key] ?? 0) +
                Number(val.increment);
            }
          } else {
            (user as Record<string, any>)[key] = val;
          }
        }
        user.updatedAt = new Date();
        return user;
      }),
    },
    business: {
      findMany: jest.fn(async ({ where, orderBy }: { where?: Record<string, any>; orderBy?: Array<Record<string, 'asc' | 'desc'>> }) => {
        const filtered = businesses.filter((b) => {
          if (!where) return true;
          if (where.hasDelivery !== undefined && b.hasDelivery !== where.hasDelivery) {
            return false;
          }
          if (where.city && !matchStringFilter(b.city, where.city)) {
            return false;
          }
          if (where.OR && Array.isArray(where.OR)) {
            const matched = where.OR.some((cond: Record<string, any>) => {
              if (cond.name) return matchStringFilter(b.name, cond.name);
              if (cond.neighborhood) return matchStringFilter(b.neighborhood, cond.neighborhood);
              if (cond.description) return matchStringFilter(b.description, cond.description);
              if (cond.city) return matchStringFilter(b.city, cond.city);
              return false;
            });
            if (!matched) return false;
          }
          return true;
        });

        const sorted = [...filtered].sort((a, b) => {
          for (const ord of orderBy ?? []) {
            if (ord.freeDeliveryAlways) {
              const diff = Number(a.freeDeliveryAlways) - Number(b.freeDeliveryAlways);
              if (diff !== 0) return ord.freeDeliveryAlways === 'asc' ? diff : -diff;
            }
            if (ord.ratingAvg) {
              const diff = toNumeric(a.ratingAvg) - toNumeric(b.ratingAvg);
              if (diff !== 0) return ord.ratingAvg === 'asc' ? diff : -diff;
            }
            if (ord.reviewCount) {
              const diff = a.reviewCount - b.reviewCount;
              if (diff !== 0) return ord.reviewCount === 'asc' ? diff : -diff;
            }
            if (ord.name) {
              const diff = a.name.localeCompare(b.name);
              if (diff !== 0) return ord.name === 'asc' ? diff : -diff;
            }
          }
          return 0;
        });

        return sorted.map(hydrateBusiness);
      }),
      findUnique: jest.fn(async ({ where }: { where: { id?: string; slug?: string } }) => {
        const found = businesses.find(
          (b) =>
            (where.id !== undefined && b.id === where.id) ||
            (where.slug !== undefined && b.slug === where.slug),
        );
        return found ? hydrateBusiness(found) : null;
      }),
      create: jest.fn(async ({ data }: { data: Record<string, any> }) => {
        if (businesses.some((b) => b.slug === data.slug)) {
          throw new Prisma.PrismaClientKnownRequestError('Unique', {
            code: 'P2002',
            clientVersion: '6.19.3',
          });
        }
        const now = new Date();
        const created = {
          id: randomUUID(),
          name: data.name,
          slug: data.slug,
          description: data.description ?? null,
          categoryId: data.category?.connect?.id ?? null,
          city: data.city,
          neighborhood: data.neighborhood ?? null,
          address: data.address ?? null,
          isOnline: false,
          isVerified: false,
          avatarUrl: null,
          coverUrl: null,
          hasDelivery: Boolean(data.hasDelivery),
          freeDeliveryAlways: false,
          freeDeliveryThreshold: null,
          deliveryFee: null,
          responseTimeLabel: null,
          ratingAvg: new Prisma.Decimal('0.00'),
          reviewCount: 0,
          createdAt: now,
          updatedAt: now,
        };
        businesses.push(created);
        return hydrateBusiness(created);
      }),
      update: jest.fn(async ({ where, data }: { where: { id: string }; data: Record<string, any> }) => {
        const found = businesses.find((b) => b.id === where.id);
        if (!found) throw new Error('Business not found');
        if (data.ratingAvg !== undefined) {
          found.ratingAvg = new Prisma.Decimal(String(data.ratingAvg));
        }
        if (data.reviewCount !== undefined) {
          found.reviewCount = Number(data.reviewCount);
        }
        found.updatedAt = new Date();
        return hydrateBusiness(found);
      }),
    },
    businessReview: {
      findMany: jest.fn(async ({ where }: { where?: { businessId?: string } }) =>
        businessReviews
          .filter((r) => !where?.businessId || r.businessId === where.businessId)
          .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
          .map((r) => {
            const author = users.find((u) => u.id === r.authorId)!;
            return {
              ...r,
              author: {
                id: author.id,
                displayName: author.displayName,
                initials: author.initials,
                avatarUrl: author.avatarUrl,
                level: author.level,
              },
            };
          }),
      ),
      create: jest.fn(async ({ data }: { data: Record<string, any> }) => {
        const created = {
          id: randomUUID(),
          businessId: data.businessId,
          authorId: data.authorId,
          rating: data.rating,
          comment: data.comment,
          isVerifiedPurchase: Boolean(data.isVerifiedPurchase),
          createdAt: new Date(),
        };
        businessReviews.push(created);
        const author = users.find((u) => u.id === created.authorId)!;
        return {
          ...created,
          author: {
            id: author.id,
            displayName: author.displayName,
            initials: author.initials,
            avatarUrl: author.avatarUrl,
            level: author.level,
          },
        };
      }),
      aggregate: jest.fn(async ({ where }: { where: { businessId: string } }) => {
        const matching = businessReviews.filter(
          (r) => r.businessId === where.businessId,
        );
        const avg =
          matching.length > 0
            ? matching.reduce((sum, r) => sum + r.rating, 0) / matching.length
            : null;
        return {
          _count: { id: matching.length },
          _avg: { rating: avg },
        };
      }),
    },
    product: {
      findMany: jest.fn(async ({ where }: { where?: Record<string, any> }) => {
        return products
          .filter((p) => {
            if (!where) return true;
            if (where.barcode && p.barcode !== where.barcode) return false;
            if (where.categoryId && p.categoryId !== where.categoryId) return false;
            if (where.category?.slug) {
              const cat = categories.find((c) => c.id === p.categoryId);
              if (cat?.slug !== where.category.slug) return false;
            }
            if (where.OR && Array.isArray(where.OR)) {
              const matched = where.OR.some((cond: Record<string, any>) => {
                if (cond.normalizedName) return matchStringFilter(p.normalizedName, cond.normalizedName);
                if (cond.name) return matchStringFilter(p.name, cond.name);
                if (cond.brand) return matchStringFilter(p.brand, cond.brand);
                if (cond.barcode) return matchStringFilter(p.barcode, cond.barcode);
                return false;
              });
              if (!matched) return false;
            }
            return true;
          })
          .map((p) => ({
            ...hydrateProduct(p),
            priceReports: sortReports(
              priceReports.filter(
                (r) =>
                  r.productId === p.id && r.status === PriceReportStatus.ACTIVE,
              ),
              { createdAt: 'desc' },
            ),
          }));
      }),
      findUnique: jest.fn(async ({ where }: { where: { id?: string; barcode?: string } }) => {
        const found = products.find(
          (p) =>
            (where.id !== undefined && p.id === where.id) ||
            (where.barcode !== undefined && p.barcode === where.barcode),
        );
        return found ? hydrateProduct(found) : null;
      }),
      create: jest.fn(async ({ data }: { data: Record<string, any> }) => {
        if (
          data.barcode &&
          products.some((p) => p.barcode === data.barcode)
        ) {
          throw new Prisma.PrismaClientKnownRequestError('Unique barcode', {
            code: 'P2002',
            clientVersion: '6.19.3',
          });
        }
        const now = new Date();
        const created = {
          id: randomUUID(),
          name: data.name,
          normalizedName: data.normalizedName,
          brand: data.brand ?? null,
          barcode: data.barcode ?? null,
          unitLabel: data.unitLabel ?? null,
          imageUrl: data.imageUrl ?? null,
          categoryId: data.categoryId,
          createdAt: now,
          updatedAt: now,
        };
        products.push(created);
        return hydrateProduct(created);
      }),
    },
    priceReport: {
      count: jest.fn(async ({ where }: { where?: Record<string, any> }) =>
        filterReports(where).length,
      ),
      findMany: jest.fn(
        async ({
          where,
          orderBy,
          skip = 0,
          take,
        }: {
          where?: Record<string, any>;
          orderBy?: Record<string, 'asc' | 'desc'> | Array<Record<string, 'asc' | 'desc'>>;
          skip?: number;
          take?: number;
        }) => {
          const sorted = sortReports(filterReports(where), orderBy);
          const sliced =
            take !== undefined ? sorted.slice(skip, skip + take) : sorted.slice(skip);
          return sliced.map(hydrateReport);
        },
      ),
      findFirst: jest.fn(
        async ({
          where,
          orderBy,
        }: {
          where?: Record<string, any>;
          orderBy?: Record<string, 'asc' | 'desc'> | Array<Record<string, 'asc' | 'desc'>>;
        }) => {
          const sorted = sortReports(filterReports(where), orderBy);
          return sorted[0] ? hydrateReport(sorted[0]) : null;
        },
      ),
      findUnique: jest.fn(async ({ where }: { where: { id: string } }) => {
        const found = priceReports.find((r) => r.id === where.id);
        return found ? hydrateReport(found) : null;
      }),
      create: jest.fn(async ({ data }: { data: Record<string, any> }) => {
        const now = new Date();
        const created = {
          id: randomUUID(),
          productId: data.productId,
          businessId: data.businessId,
          authorId: data.authorId,
          price: new Prisma.Decimal(String(data.price)),
          previousPrice:
            data.previousPrice !== null && data.previousPrice !== undefined
              ? new Prisma.Decimal(String(data.previousPrice))
              : null,
          currencyCode: data.currencyCode ?? 'USD',
          discountPercent: data.discountPercent ?? null,
          proofImageUrl: data.proofImageUrl ?? null,
          notes: data.notes ?? null,
          status: data.status ?? PriceReportStatus.ACTIVE,
          badgeType: data.badgeType ?? PriceBadgeType.NONE,
          confirmationsCount: data.confirmationsCount ?? 0,
          commentsCount: data.commentsCount ?? 0,
          expiresAt: data.expiresAt ?? null,
          createdAt: now,
          updatedAt: now,
        };
        priceReports.push(created);
        return hydrateReport(created);
      }),
      update: jest.fn(async ({ where, data }: { where: { id: string }; data: Record<string, any> }) => {
        const found = priceReports.find((r) => r.id === where.id);
        if (!found) throw new Error('PriceReport not found');
        Object.assign(found, data, { updatedAt: new Date() });
        return hydrateReport(found);
      }),
      updateMany: jest.fn(async ({ where, data }: { where?: Record<string, any>; data: Record<string, any> }) => {
        const matched = filterReports(where);
        for (const r of matched) {
          Object.assign(r, data, { updatedAt: new Date() });
        }
        return { count: matched.length };
      }),
    },
    priceConfirmation: {
      findMany: jest.fn(async ({ where }: { where?: { userId?: string; priceReportId?: { in: string[] } } }) =>
        priceConfirmations.filter(
          (c) =>
            (!where?.userId || c.userId === where.userId) &&
            (!where?.priceReportId?.in ||
              where.priceReportId.in.includes(c.priceReportId)),
        ),
      ),
      findUnique: jest.fn(async ({ where }: { where: { priceReportId_userId: { priceReportId: string; userId: string } } }) =>
        priceConfirmations.find(
          (c) =>
            c.priceReportId === where.priceReportId_userId.priceReportId &&
            c.userId === where.priceReportId_userId.userId,
        ) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: { priceReportId: string; userId: string } }) => {
        const created = {
          id: randomUUID(),
          priceReportId: data.priceReportId,
          userId: data.userId,
          createdAt: new Date(),
        };
        priceConfirmations.push(created);
        return created;
      }),
      delete: jest.fn(async ({ where }: { where: { id: string } }) => {
        const idx = priceConfirmations.findIndex((c) => c.id === where.id);
        if (idx >= 0) priceConfirmations.splice(idx, 1);
      }),
      count: jest.fn(async ({ where }: { where: { priceReportId: string } }) =>
        priceConfirmations.filter((c) => c.priceReportId === where.priceReportId)
          .length,
      ),
    },
    savedPriceReport: {
      count: jest.fn(async ({ where }: { where?: { userId?: string } }) =>
        savedPriceReports.filter((s) => !where?.userId || s.userId === where.userId).length,
      ),
      findMany: jest.fn(async ({ where }: { where?: { userId?: string; priceReportId?: { in: string[] } } }) =>
        savedPriceReports
          .filter(
            (s) =>
              (!where?.userId || s.userId === where.userId) &&
              (!where?.priceReportId?.in ||
                where.priceReportId.in.includes(s.priceReportId)),
          )
          .map((s) => ({
            ...s,
            priceReport: hydrateReport(
              priceReports.find((r) => r.id === s.priceReportId)!,
            ),
          })),
      ),
      findUnique: jest.fn(async ({ where }: { where: { priceReportId_userId: { priceReportId: string; userId: string } } }) =>
        savedPriceReports.find(
          (s) =>
            s.priceReportId === where.priceReportId_userId.priceReportId &&
            s.userId === where.priceReportId_userId.userId,
        ) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: { priceReportId: string; userId: string } }) => {
        const created = {
          id: randomUUID(),
          priceReportId: data.priceReportId,
          userId: data.userId,
          createdAt: new Date(),
        };
        savedPriceReports.push(created);
        return created;
      }),
      delete: jest.fn(async ({ where }: { where: { id: string } }) => {
        const idx = savedPriceReports.findIndex((s) => s.id === where.id);
        if (idx >= 0) savedPriceReports.splice(idx, 1);
      }),
    },
    comment: {
      count: jest.fn(async ({ where }: { where?: { authorId?: string; priceReportId?: string } }) =>
        comments.filter(
          (c) =>
            (!where?.authorId || c.authorId === where.authorId) &&
            (!where?.priceReportId || c.priceReportId === where.priceReportId),
        ).length,
      ),
      findMany: jest.fn(
        async ({
          where,
          orderBy,
        }: {
          where?: {
            authorId?: string;
            priceReportId?: string | { in: string[] };
            parentId?: string | null;
          };
          orderBy?: { createdAt?: 'asc' | 'desc' };
        }) => {
          const filtered = comments.filter((c) => {
            if (where?.authorId && c.authorId !== where.authorId) return false;
            if (where?.priceReportId) {
              if (typeof where.priceReportId === 'string') {
                if (c.priceReportId !== where.priceReportId) return false;
              } else if (
                where.priceReportId.in &&
                !where.priceReportId.in.includes(c.priceReportId)
              ) {
                return false;
              }
            }
            if (where?.parentId !== undefined && c.parentId !== where.parentId) {
              return false;
            }
            return true;
          });

          const sorted = [...filtered].sort((a, b) => {
            const diff = a.createdAt.getTime() - b.createdAt.getTime();
            return orderBy?.createdAt === 'desc' ? -diff : diff;
          });

          return sorted.map((c) => {
            const author = users.find((u) => u.id === c.authorId)!;
            const report = priceReports.find((r) => r.id === c.priceReportId)!;
            const prod = products.find((p) => p.id === report.productId)!;
            const biz = businesses.find((b) => b.id === report.businessId)!;
            return {
              ...c,
              author: {
                id: author.id,
                displayName: author.displayName,
                initials: author.initials,
                avatarUrl: author.avatarUrl,
                level: author.level,
              },
              priceReport: {
                id: report.id,
                productId: report.productId,
                price: report.price,
                currencyCode: report.currencyCode,
                product: {
                  id: prod.id,
                  name: prod.name,
                  unitLabel: prod.unitLabel,
                },
                business: {
                  id: biz.id,
                  name: biz.name,
                  city: biz.city,
                },
              },
            };
          });
        },
      ),
      findUnique: jest.fn(async ({ where }: { where: { id: string } }) =>
        comments.find((c) => c.id === where.id) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Record<string, any> }) => {
        const created = {
          id: randomUUID(),
          priceReportId: data.priceReportId,
          authorId: data.authorId,
          parentId: data.parentId ?? null,
          body: data.body,
          likesCount: 0,
          createdAt: new Date(),
        };
        comments.push(created);
        const author = users.find((u) => u.id === created.authorId)!;
        return {
          ...created,
          author: {
            id: author.id,
            displayName: author.displayName,
            initials: author.initials,
            avatarUrl: author.avatarUrl,
            level: author.level,
          },
        };
      }),
      update: jest.fn(async ({ where, data }: { where: { id: string }; data: Record<string, any> }) => {
        const found = comments.find((c) => c.id === where.id);
        if (!found) throw new Error('Comment not found');
        Object.assign(found, data);
        return found;
      }),
    },
    commentLike: {
      findMany: jest.fn(async ({ where }: { where?: { userId?: string; commentId?: { in: string[] } } }) =>
        commentLikes.filter(
          (l) =>
            (!where?.userId || l.userId === where.userId) &&
            (!where?.commentId?.in || where.commentId.in.includes(l.commentId)),
        ),
      ),
      findUnique: jest.fn(async ({ where }: { where: { commentId_userId: { commentId: string; userId: string } } }) =>
        commentLikes.find(
          (l) =>
            l.commentId === where.commentId_userId.commentId &&
            l.userId === where.commentId_userId.userId,
        ) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: { commentId: string; userId: string } }) => {
        const created = {
          id: randomUUID(),
          commentId: data.commentId,
          userId: data.userId,
          createdAt: new Date(),
        };
        commentLikes.push(created);
        return created;
      }),
      delete: jest.fn(async ({ where }: { where: { id: string } }) => {
        const idx = commentLikes.findIndex((l) => l.id === where.id);
        if (idx >= 0) commentLikes.splice(idx, 1);
      }),
      count: jest.fn(async ({ where }: { where: { commentId: string } }) =>
        commentLikes.filter((l) => l.commentId === where.commentId).length,
      ),
    },
  };

  return client;
}

describe('Preciar API M2 Domain (e2e)', () => {
  let app: INestApplication;
  let lauraToken: string;
  let elenaToken: string;

  beforeAll(async () => {
    const prismaMock = createDomainStatefulPrismaMock();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    const expressApp =
      moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(expressApp);
    await expressApp.init();
    app = expressApp;

    const lauraSession = await request(app.getHttpServer())
      .post('/api/v1/auth/demo-session')
      .send({ userId: '22222222-2222-4222-8222-222222222201' })
      .expect(200);
    lauraToken = lauraSession.body.accessToken;

    const elenaSession = await request(app.getHttpServer())
      .post('/api/v1/auth/demo-session')
      .send({ userId: '22222222-2222-4222-8222-222222222203' })
      .expect(200);
    elenaToken = elenaSession.body.accessToken;
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('registers all M2 routes in Swagger /api/docs-json', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);

    expect(res.body.paths?.['/api/v1/products']).toBeDefined();
    expect(res.body.paths?.['/api/v1/products/{id}/comparison']).toBeDefined();
    expect(res.body.paths?.['/api/v1/price-reports']).toBeDefined();
    expect(res.body.paths?.['/api/v1/price-reports/{id}/confirm']).toBeDefined();
    expect(res.body.paths?.['/api/v1/price-reports/{id}/save']).toBeDefined();
    expect(res.body.paths?.['/api/v1/price-reports/{id}/comments']).toBeDefined();
    expect(res.body.paths?.['/api/v1/comments/{id}/like']).toBeDefined();
    expect(res.body.paths?.['/api/v1/businesses']).toBeDefined();
    expect(res.body.paths?.['/api/v1/businesses/{id}/reviews']).toBeDefined();
  });

  it('Products: search, barcode lookup, quick-create (201/401/404/409), and comparison', async () => {
    const searchRes = await request(app.getHttpServer())
      .get('/api/v1/products')
      .query({ q: 'inalambricos', category: 'all' })
      .expect(200);

    expect(searchRes.body).toHaveLength(1);
    expect(searchRes.body[0].name).toContain('Sony');
    expect(searchRes.body[0].storesCount).toBe(0);
    expect(searchRes.body[0].minPrice).toBeNull();

    const barcodeRes = await request(app.getHttpServer())
      .get('/api/v1/products')
      .query({ barcode: '8410010200015' })
      .expect(200);
    expect(barcodeRes.body).toHaveLength(1);
    expect(typeof barcodeRes.body[0].minPrice).toBe('number');
    expect(barcodeRes.body[0].minPrice).toBe(6.45);
    expect(typeof barcodeRes.body[0].avgPrice).toBe('number');
    expect(barcodeRes.body[0].storesCount).toBe(3);

    await request(app.getHttpServer())
      .post('/api/v1/products')
      .send({
        name: 'Café Molido',
        categoryId: '11111111-1111-4111-8111-111111111102',
      })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${lauraToken}`)
      .send({
        name: 'Producto Duplicado',
        categoryId: '11111111-1111-4111-8111-111111111102',
        barcode: '8410010200015',
      })
      .expect(409);

    const createdProduct = await request(app.getHttpServer())
      .post('/api/v1/products')
      .set('Authorization', `Bearer ${lauraToken}`)
      .send({
        name: '  Café Nescafé Clásico 200g  ',
        categoryId: '11111111-1111-4111-8111-111111111102',
        brand: 'Nescafé',
        barcode: '7501058617811',
        imageUrl: '/uploads/nescafe.png',
      })
      .expect(201);
    expect(createdProduct.body.normalizedName).toBe('cafe nescafe clasico 200g');

    const compAnon = await request(app.getHttpServer())
      .get('/api/v1/products/44444444-4444-4444-8444-444444444401/comparison')
      .expect(200);
    expect(compAnon.body.comparisons).toHaveLength(3);
    expect(compAnon.body.comparisons.map((c: { price: number }) => c.price)).toEqual([
      6.45, 6.95, 7.5,
    ]);
    expect(compAnon.body.comparisons[0].diffFromLowest).toBe(0);
    expect(compAnon.body.comparisons[1].diffFromLowest).toBe(0.5);
    expect(compAnon.body.comparisons[0].isConfirmedByMe).toBe(false);
    expect(compAnon.body.featuredReport.priceReportId).toBe(
      '55555555-5555-4555-8555-555555555501',
    );
    expect(compAnon.body.comments).toHaveLength(1);

    const compElena = await request(app.getHttpServer())
      .get('/api/v1/products/44444444-4444-4444-8444-444444444401/comparison')
      .set('Authorization', `Bearer ${elenaToken}`)
      .expect(200);
    expect(compElena.body.comparisons[0].isConfirmedByMe).toBe(true);

    await request(app.getHttpServer())
      .get('/api/v1/products/44444444-4444-4444-8444-999999999999/comparison')
      .expect(404);
  });

  it('PriceReports: feed, detail, publish with inline entities + LOWEST + points, atomic confirm & save', async () => {
    const feedRes = await request(app.getHttpServer())
      .get('/api/v1/price-reports')
      .query({ category: 'viveres', city: 'Madrid', page: 1, limit: 1 })
      .expect(200);

    expect(feedRes.body.total).toBe(2);
    expect(feedRes.body.hasMore).toBe(true);
    expect(feedRes.body.items[0].competitorStores).toHaveLength(2);
    expect(typeof feedRes.body.items[0].price).toBe('number');
    expect(typeof feedRes.body.items[0].business.ratingAvg).toBe('number');
    expect(feedRes.body.items[0].previewComment?.id).toBe(
      '66666666-6666-4666-8666-666666666601',
    );

    await request(app.getHttpServer())
      .get('/api/v1/price-reports')
      .query({ limit: 99 })
      .expect(400);

    const detailRes = await request(app.getHttpServer())
      .get('/api/v1/price-reports/55555555-5555-4555-8555-555555555501')
      .expect(200);
    expect(detailRes.body.report.id).toBe('55555555-5555-4555-8555-555555555501');
    expect(detailRes.body.comparisons).toHaveLength(3);
    expect(detailRes.body.comments).toHaveLength(1);

    // Confirm: Laura adds 3rd confirmation -> promotes report 501 from LOWEST to VERIFIED
    const confirmPromote = await request(app.getHttpServer())
      .post('/api/v1/price-reports/55555555-5555-4555-8555-555555555501/confirm')
      .set('Authorization', `Bearer ${lauraToken}`)
      .expect(200);
    expect(confirmPromote.body).toEqual({
      isConfirmedByMe: true,
      confirmationsCount: 3,
      badgeType: PriceBadgeType.VERIFIED,
    });

    // Toggle off -> 2 confirmations, reverts VERIFIED -> LOWEST
    const confirmDemote = await request(app.getHttpServer())
      .post('/api/v1/price-reports/55555555-5555-4555-8555-555555555501/confirm')
      .set('Authorization', `Bearer ${lauraToken}`)
      .expect(200);
    expect(confirmDemote.body).toEqual({
      isConfirmedByMe: false,
      confirmationsCount: 2,
      badgeType: PriceBadgeType.LOWEST,
    });

    // Save toggle reflected in /users/me/activity
    const saveRes = await request(app.getHttpServer())
      .post('/api/v1/price-reports/55555555-5555-4555-8555-555555555501/save')
      .set('Authorization', `Bearer ${lauraToken}`)
      .expect(200);
    expect(saveRes.body).toEqual({ isSavedByMe: true });

    const activityRes = await request(app.getHttpServer())
      .get('/api/v1/users/me/activity')
      .set('Authorization', `Bearer ${lauraToken}`)
      .expect(200);
    expect(activityRes.body.savedPrices).toHaveLength(1);

    // Publish XOR violation -> 400
    await request(app.getHttpServer())
      .post('/api/v1/price-reports')
      .set('Authorization', `Bearer ${lauraToken}`)
      .send({
        productId: '44444444-4444-4444-8444-444444444401',
        price: 5.9,
      })
      .expect(400);

    // Publish cheaper price for Carbonell at a new inline business -> beats 6.45, gets LOWEST, +20 points for Elena
    const elenaBefore = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${elenaToken}`)
      .expect(200);
    const prevPoints = elenaBefore.body.points;

    const published = await request(app.getHttpServer())
      .post('/api/v1/price-reports')
      .set('Authorization', `Bearer ${elenaToken}`)
      .send({
        productId: '44444444-4444-4444-8444-444444444401',
        newBusiness: {
          name: 'Alcampo Pío XII',
          city: 'Madrid',
          hasDelivery: true,
        },
        price: 5.99,
        previousPrice: 8.9,
        proofImageUrl: '/uploads/alcampo-ticket.jpg',
      })
      .expect(201);

    expect(published.body.badgeType).toBe(PriceBadgeType.LOWEST);
    expect(published.body.discountPercent).toBe(33);
    expect(typeof published.body.price).toBe('number');
    expect(published.body.business.slug).toBe('alcampo-pio-xii');

    const elenaAfter = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${elenaToken}`)
      .expect(200);
    expect(elenaAfter.body.points).toBe(prevPoints + 20);
  });

  it('Comments: create root + reply, cross-report parent 400, nested tree, and like toggle', async () => {
    const rootComment = await request(app.getHttpServer())
      .post('/api/v1/price-reports/55555555-5555-4555-8555-555555555502/comments')
      .set('Authorization', `Bearer ${lauraToken}`)
      .send({ body: '  ¿Quedan unidades en tienda?  ' })
      .expect(201);
    expect(rootComment.body.body).toBe('¿Quedan unidades en tienda?');
    expect(rootComment.body.replies).toEqual([]);

    // Cross-report parentId -> 400
    await request(app.getHttpServer())
      .post('/api/v1/price-reports/55555555-5555-4555-8555-555555555501/comments')
      .set('Authorization', `Bearer ${elenaToken}`)
      .send({
        body: 'Respuesta cruzada',
        parentId: rootComment.body.id,
      })
      .expect(400);

    const replyComment = await request(app.getHttpServer())
      .post('/api/v1/price-reports/55555555-5555-4555-8555-555555555502/comments')
      .set('Authorization', `Bearer ${elenaToken}`)
      .send({
        body: 'Sí, acabo de ver varias.',
        parentId: rootComment.body.id,
      })
      .expect(201);
    expect(replyComment.body.parentId).toBe(rootComment.body.id);

    const likeOn = await request(app.getHttpServer())
      .post(`/api/v1/comments/${replyComment.body.id}/like`)
      .set('Authorization', `Bearer ${lauraToken}`)
      .expect(200);
    expect(likeOn.body).toEqual({ isLikedByMe: true, likesCount: 1 });

    const treeRes = await request(app.getHttpServer())
      .get('/api/v1/price-reports/55555555-5555-4555-8555-555555555502/comments')
      .set('Authorization', `Bearer ${lauraToken}`)
      .expect(200);
    expect(treeRes.body).toHaveLength(1);
    expect(treeRes.body[0].replies).toHaveLength(1);
    expect(treeRes.body[0].replies[0].isLikedByMe).toBe(true);
    expect(treeRes.body[0].replies[0].likesCount).toBe(1);
  });

  it('Businesses: ranking filters (top|delivery|reviews), unique slug creation, and atomic review aggregation', async () => {
    const topRes = await request(app.getHttpServer())
      .get('/api/v1/businesses')
      .query({ filter: 'top' })
      .expect(200);
    expect(topRes.body[0].slug).toBe('mercado-san-anton-express');
    expect(typeof topRes.body[0].ratingAvg).toBe('number');

    const deliveryRes = await request(app.getHttpServer())
      .get('/api/v1/businesses')
      .query({ filter: 'delivery' })
      .expect(200);
    expect(deliveryRes.body.every((b: { hasDelivery: boolean }) => b.hasDelivery)).toBe(true);
    expect(deliveryRes.body[0].freeDeliveryAlways).toBe(true);

    const reviewsRankRes = await request(app.getHttpServer())
      .get('/api/v1/businesses')
      .query({ filter: 'reviews' })
      .expect(200);
    expect(reviewsRankRes.body[0].slug).toBe('carrefour-hortaleza');

    // Create business with colliding name -> -2 suffix
    const createdBiz = await request(app.getHttpServer())
      .post('/api/v1/businesses')
      .set('Authorization', `Bearer ${lauraToken}`)
      .send({
        name: 'Mercado San Antón Express',
        city: 'Madrid',
        hasDelivery: true,
      })
      .expect(201);
    expect(createdBiz.body.slug).toBe('mercado-san-anton-express-2');
    expect(typeof createdBiz.body.ratingAvg).toBe('number');

    // Submit review -> ratingAvg recalculated atomically
    await request(app.getHttpServer())
      .post('/api/v1/businesses/33333333-3333-4333-8333-333333333302/reviews')
      .set('Authorization', `Bearer ${elenaToken}`)
      .send({ rating: 6, comment: 'Inválido' })
      .expect(400);

    const reviewRes = await request(app.getHttpServer())
      .post('/api/v1/businesses/33333333-3333-4333-8333-333333333302/reviews')
      .set('Authorization', `Bearer ${elenaToken}`)
      .send({
        rating: 5,
        comment: 'Precios excelentes hoy.',
        isVerifiedPurchase: true,
      })
      .expect(201);

    expect(reviewRes.body.business).toEqual({
      id: '33333333-3333-4333-8333-333333333302',
      ratingAvg: 4.5,
      reviewCount: 2,
    });
    expect(typeof reviewRes.body.business.ratingAvg).toBe('number');

    const reviewsList = await request(app.getHttpServer())
      .get('/api/v1/businesses/33333333-3333-4333-8333-333333333302/reviews')
      .expect(200);
    expect(reviewsList.body).toHaveLength(2);
    expect(reviewsList.body[0].rating).toBe(5);
  });

  it('Remediation regressions: empty page/limit defaults, boolean rejection, and latest-per-store LOWEST + competitorStores consistency', async () => {
    // Bug 2: empty ?page=&limit= query params fall back to defaults (200 OK) while invalid strings/booleans still 400
    const emptyPagingRes = await request(app.getHttpServer())
      .get('/api/v1/price-reports?page=&limit=')
      .expect(200);
    expect(emptyPagingRes.body.page).toBe(1);
    expect(emptyPagingRes.body.limit).toBe(10);
    expect(Array.isArray(emptyPagingRes.body.items)).toBe(true);

    await request(app.getHttpServer())
      .get('/api/v1/price-reports?page=0&limit=10')
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/v1/price-reports?page=abc')
      .expect(400);

    // Bug 3: JSON booleans must NOT coerce to 1 on price, previousPrice, or rating
    await request(app.getHttpServer())
      .post('/api/v1/price-reports')
      .set('Authorization', `Bearer ${lauraToken}`)
      .send({
        productId: '44444444-4444-4444-8444-444444444402',
        businessId: '33333333-3333-4333-8333-333333333301',
        price: true,
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/price-reports')
      .set('Authorization', `Bearer ${lauraToken}`)
      .send({
        productId: '44444444-4444-4444-8444-444444444402',
        businessId: '33333333-3333-4333-8333-333333333301',
        price: 299.99,
        previousPrice: true,
      })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/businesses/33333333-3333-4333-8333-333333333301/reviews')
      .set('Authorization', `Bearer ${lauraToken}`)
      .send({
        rating: true,
        comment: 'No debería aceptar booleanos',
      })
      .expect(400);

    // Bug 1: latest-active-report-per-store consistency across LOWEST badge & competitorStores
    const delay = () => new Promise((resolve) => setTimeout(resolve, 10));
    const sonyProductId = '44444444-4444-4444-8444-444444444402';
    const biz1Id = '33333333-3333-4333-8333-333333333301';
    const biz2Id = '33333333-3333-4333-8333-333333333302';
    const biz3Id = '33333333-3333-4333-8333-333333333303';

    // Store 1 posts $200 (LOWEST)
    const r1 = await request(app.getHttpServer())
      .post('/api/v1/price-reports')
      .set('Authorization', `Bearer ${lauraToken}`)
      .send({ productId: sonyProductId, businessId: biz1Id, price: 200 })
      .expect(201);
    expect(r1.body.badgeType).toBe(PriceBadgeType.LOWEST);

    await delay();

    // Store 1 updates price upward to $500 -> becomes latest active for Store 1 (still only store, so LOWEST; old $200 demoted)
    const r2 = await request(app.getHttpServer())
      .post('/api/v1/price-reports')
      .set('Authorization', `Bearer ${elenaToken}`)
      .send({ productId: sonyProductId, businessId: biz1Id, price: 500 })
      .expect(201);
    expect(r2.body.badgeType).toBe(PriceBadgeType.LOWEST);

    const oldDetailAfterUpdate = await request(app.getHttpServer())
      .get(`/api/v1/price-reports/${r1.body.id}`)
      .expect(200);
    expect(oldDetailAfterUpdate.body.report.badgeType).toBe(PriceBadgeType.NONE);

    await delay();

    // Store 2 posts $300 -> cheaper than Store 1's current $500, so Store 2 gets LOWEST (not blocked by superseded $200)
    const r3 = await request(app.getHttpServer())
      .post('/api/v1/price-reports')
      .set('Authorization', `Bearer ${lauraToken}`)
      .send({ productId: sonyProductId, businessId: biz2Id, price: 300 })
      .expect(201);
    expect(r3.body.badgeType).toBe(PriceBadgeType.LOWEST);

    await delay();

    // Store 3 posts $400 -> feed item for Store 3 must show Store 2 ($300) and Store 1 ($500), NEVER superseded $200
    const r4 = await request(app.getHttpServer())
      .post('/api/v1/price-reports')
      .set('Authorization', `Bearer ${elenaToken}`)
      .send({ productId: sonyProductId, businessId: biz3Id, price: 400 })
      .expect(201);
    expect(r4.body.badgeType).toBe(PriceBadgeType.NONE);

    const sonyFeed = await request(app.getHttpServer())
      .get('/api/v1/price-reports')
      .query({ q: 'Sony' })
      .expect(200);
    const store3FeedItem = sonyFeed.body.items.find(
      (item: { id: string }) => item.id === r4.body.id,
    );
    expect(store3FeedItem).toBeDefined();
    expect(store3FeedItem.competitorStores).toEqual([
      {
        businessId: biz2Id,
        businessName: 'Mercadona Chamberí',
        price: 300,
        currencyCode: 'USD',
      },
      {
        businessId: biz1Id,
        businessName: 'Mercado San Antón Express',
        price: 500,
        currencyCode: 'USD',
      },
    ]);

    // Verify GET /products/:id/comparison matches the exact same store prices (300, 400, 500)
    const sonyComparison = await request(app.getHttpServer())
      .get(`/api/v1/products/${sonyProductId}/comparison`)
      .expect(200);
    expect(
      sonyComparison.body.comparisons.map((c: { price: number }) => c.price),
    ).toEqual([300, 400, 500]);

    // Store 2 now updates upward from $300 to $600 -> Store 3 ($400) should automatically become LOWEST
    await delay();
    const r5 = await request(app.getHttpServer())
      .post('/api/v1/price-reports')
      .set('Authorization', `Bearer ${lauraToken}`)
      .send({ productId: sonyProductId, businessId: biz2Id, price: 600 })
      .expect(201);
    expect(r5.body.badgeType).toBe(PriceBadgeType.NONE);

    const store3AfterUpward = await request(app.getHttpServer())
      .get(`/api/v1/price-reports/${r4.body.id}`)
      .expect(200);
    expect(store3AfterUpward.body.report.badgeType).toBe(PriceBadgeType.LOWEST);

    const store2OldAfterUpward = await request(app.getHttpServer())
      .get(`/api/v1/price-reports/${r3.body.id}`)
      .expect(200);
    expect(store2OldAfterUpward.body.report.badgeType).toBe(PriceBadgeType.NONE);
  });
});
