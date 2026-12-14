import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PriceBadgeType, PriceReportStatus, Prisma } from '@prisma/client';
import { BusinessesService } from '../businesses/businesses.service';
import { CommentsService } from '../comments/comments.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProductsService } from '../products/products.service';
import {
  POINTS_PER_PRICE_REPORT,
  PriceReportsService,
  calculateDiscountPercent,
  calculateUserLevel,
} from './price-reports.service';

describe('PriceReportsService', () => {
  const category = {
    id: '11111111-1111-4111-8111-111111111102',
    slug: 'viveres',
    name: 'Víveres',
    icon: 'shopping_basket',
    sortOrder: 2,
  };

  const product = {
    id: '44444444-4444-4444-8444-444444444401',
    name: 'Aceite Carbonell 1L',
    normalizedName: 'aceite carbonell 1l',
    brand: 'Carbonell',
    barcode: null,
    unitLabel: '1L',
    imageUrl: null,
    categoryId: category.id,
    category,
  };

  const business = {
    id: '33333333-3333-4333-8333-333333333301',
    name: 'Mercadona Chamberí',
    slug: 'mercadona-chamberi',
    description: null,
    categoryId: category.id,
    city: 'Madrid',
    neighborhood: 'Chamberí',
    address: null,
    isOnline: false,
    isVerified: true,
    avatarUrl: null,
    coverUrl: null,
    hasDelivery: true,
    freeDeliveryAlways: false,
    freeDeliveryThreshold: new Prisma.Decimal('50.00'),
    deliveryFee: new Prisma.Decimal('3.90'),
    responseTimeLabel: null,
    ratingAvg: new Prisma.Decimal('4.50'),
    reviewCount: 4,
  };

  const author = {
    id: '22222222-2222-4222-8222-222222222201',
    displayName: 'Laura M.',
    initials: 'LM',
    avatarUrl: null,
    level: 4,
  };

  describe('pure helpers', () => {
    it('calculates discountPercent accurately and returns null when not discounted', () => {
      expect(calculateDiscountPercent(6.45, 8.9)).toBe(28);
      expect(calculateDiscountPercent(9.25, 13.5)).toBe(31);
      expect(calculateDiscountPercent(14.9, 16.5)).toBe(10);
      expect(calculateDiscountPercent(10, 10)).toBeNull();
      expect(calculateDiscountPercent(12, 10)).toBeNull();
      expect(calculateDiscountPercent(10, null)).toBeNull();
      expect(calculateDiscountPercent(10, undefined)).toBeNull();
    });

    it('calculates user level thresholds', () => {
      expect(calculateUserLevel(120)).toBe(1);
      expect(calculateUserLevel(200)).toBe(2);
      expect(calculateUserLevel(499)).toBe(2);
      expect(calculateUserLevel(500)).toBe(3);
      expect(calculateUserLevel(1000)).toBe(4);
      expect(calculateUserLevel(2000)).toBe(5);
    });
  });

  describe('findAll', () => {
    it('returns paginated feed with batched competitorStores, previewComment, auth flags, and Decimal numbers', async () => {
      const reportRow = {
        id: 'rep-1',
        productId: product.id,
        businessId: business.id,
        authorId: author.id,
        price: new Prisma.Decimal('6.45'),
        previousPrice: new Prisma.Decimal('8.90'),
        currencyCode: 'USD',
        discountPercent: 28,
        proofImageUrl: '/uploads/ticket.png',
        notes: 'Pasillo 4',
        status: PriceReportStatus.ACTIVE,
        badgeType: PriceBadgeType.VERIFIED,
        confirmationsCount: 4,
        commentsCount: 1,
        expiresAt: null,
        createdAt: new Date('2026-01-04T00:00:00Z'),
        updatedAt: new Date('2026-01-04T00:00:00Z'),
        product,
        business,
        author,
      };

      const prisma = {
        priceReport: {
          count: jest.fn().mockResolvedValue(12),
          findMany: jest
            .fn()
            .mockResolvedValueOnce([reportRow])
            .mockResolvedValueOnce([
              {
                productId: product.id,
                businessId: business.id,
                price: new Prisma.Decimal('6.45'),
                currencyCode: 'USD',
                business: { id: business.id, name: business.name },
              },
              {
                productId: product.id,
                businessId: 'b-2',
                price: new Prisma.Decimal('6.95'),
                currencyCode: 'USD',
                business: { id: 'b-2', name: 'Carrefour' },
              },
              {
                productId: product.id,
                businessId: 'b-3',
                price: new Prisma.Decimal('7.20'),
                currencyCode: 'USD',
                business: { id: 'b-3', name: 'El Olivo' },
              },
              {
                productId: product.id,
                businessId: 'b-4',
                price: new Prisma.Decimal('7.90'),
                currencyCode: 'USD',
                business: { id: 'b-4', name: 'Otro' },
              },
            ]),
        },
        comment: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'c-1',
              priceReportId: 'rep-1',
              body: 'Confirmado en tienda',
              createdAt: new Date('2026-01-05T00:00:00Z'),
              author: {
                id: author.id,
                displayName: author.displayName,
                initials: author.initials,
                avatarUrl: null,
              },
            },
          ]),
        },
        priceConfirmation: {
          findMany: jest.fn().mockResolvedValue([{ priceReportId: 'rep-1' }]),
        },
        savedPriceReport: {
          findMany: jest.fn().mockResolvedValue([]),
        },
      } as unknown as PrismaService;

      const service = new PriceReportsService(
        prisma,
        {} as ProductsService,
        {} as BusinessesService,
        {} as CommentsService,
      );

      const res = await service.findAll({ page: 1, limit: 1 }, author.id);

      expect(res.total).toBe(12);
      expect(res.hasMore).toBe(true);
      expect(res.items).toHaveLength(1);
      expect(res.items[0].price).toBe(6.45);
      expect(typeof res.items[0].price).toBe('number');
      expect(res.items[0].previousPrice).toBe(8.9);
      expect(res.items[0].business.ratingAvg).toBe(4.5);
      expect(res.items[0].isConfirmedByMe).toBe(true);
      expect(res.items[0].isSavedByMe).toBe(false);
      expect(res.items[0].competitorStores).toEqual([
        { businessId: 'b-2', businessName: 'Carrefour', price: 6.95, currencyCode: 'USD' },
        { businessId: 'b-3', businessName: 'El Olivo', price: 7.2, currencyCode: 'USD' },
      ]);
      expect(res.items[0].previewComment?.id).toBe('c-1');
    });

    it('deduplicates competitorStores to latest active report per store before sorting by price', async () => {
      const reportRow = {
        id: 'rep-1',
        productId: product.id,
        businessId: business.id,
        authorId: author.id,
        price: new Prisma.Decimal('6.45'),
        previousPrice: null,
        currencyCode: 'USD',
        discountPercent: null,
        proofImageUrl: null,
        notes: null,
        status: PriceReportStatus.ACTIVE,
        badgeType: PriceBadgeType.LOWEST,
        confirmationsCount: 0,
        commentsCount: 0,
        expiresAt: null,
        createdAt: new Date('2026-01-04T00:00:00Z'),
        updatedAt: new Date('2026-01-04T00:00:00Z'),
        product,
        business,
        author,
      };

      const prisma = {
        priceReport: {
          count: jest.fn().mockResolvedValue(1),
          findMany: jest
            .fn()
            .mockResolvedValueOnce([reportRow])
            .mockResolvedValueOnce([
              {
                productId: product.id,
                businessId: 'b-2',
                price: new Prisma.Decimal('7.50'),
                currencyCode: 'USD',
                createdAt: new Date('2026-01-06T00:00:00Z'),
                business: { id: 'b-2', name: 'Carrefour' },
              },
              {
                productId: product.id,
                businessId: 'b-3',
                price: new Prisma.Decimal('7.20'),
                currencyCode: 'USD',
                createdAt: new Date('2026-01-05T00:00:00Z'),
                business: { id: 'b-3', name: 'El Olivo' },
              },
              {
                productId: product.id,
                businessId: 'b-2',
                price: new Prisma.Decimal('5.00'),
                currencyCode: 'USD',
                createdAt: new Date('2026-01-02T00:00:00Z'),
                business: { id: 'b-2', name: 'Carrefour' },
              },
            ]),
        },
        comment: { findMany: jest.fn().mockResolvedValue([]) },
        priceConfirmation: { findMany: jest.fn().mockResolvedValue([]) },
        savedPriceReport: { findMany: jest.fn().mockResolvedValue([]) },
      } as unknown as PrismaService;

      const service = new PriceReportsService(
        prisma,
        {} as ProductsService,
        {} as BusinessesService,
        {} as CommentsService,
      );

      const res = await service.findAll({ page: 1, limit: 10 }, null);

      expect(res.items[0].competitorStores).toEqual([
        { businessId: 'b-3', businessName: 'El Olivo', price: 7.2, currencyCode: 'USD' },
        { businessId: 'b-2', businessName: 'Carrefour', price: 7.5, currencyCode: 'USD' },
      ]);
    });
  });

  describe('create', () => {
    it('enforces XOR validation for productId|newProduct and businessId|newBusiness', async () => {
      const service = new PriceReportsService(
        {} as PrismaService,
        {} as ProductsService,
        {} as BusinessesService,
        {} as CommentsService,
      );

      await expect(
        service.create(
          {
            productId: product.id,
            newProduct: { name: 'Dup', categoryId: category.id },
            businessId: business.id,
            price: 5,
          },
          author.id,
        ),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.create(
          {
            productId: product.id,
            price: 5,
          },
          author.id,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('creates report with inline newProduct/newBusiness, assigns LOWEST badge, demotes prior LOWEST, and awards author points', async () => {
      const updateMany = jest.fn().mockResolvedValue({ count: 1 });
      const userUpdate = jest
        .fn()
        .mockResolvedValueOnce({ id: author.id, points: 210, level: 1 })
        .mockResolvedValueOnce({ id: author.id, level: 2 });

      const tx = {
        priceReport: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'old-lowest',
              businessId: 'other-biz',
              price: new Prisma.Decimal('7.00'),
              badgeType: PriceBadgeType.LOWEST,
              confirmationsCount: 0,
              createdAt: new Date('2026-01-01T00:00:00Z'),
            },
          ]),
          updateMany,
          create: jest.fn().mockResolvedValue({
            id: 'rep-new',
            productId: product.id,
            businessId: business.id,
            authorId: author.id,
            price: new Prisma.Decimal('6.45'),
            previousPrice: new Prisma.Decimal('8.90'),
            currencyCode: 'USD',
            discountPercent: 28,
            proofImageUrl: null,
            notes: null,
            status: PriceReportStatus.ACTIVE,
            badgeType: PriceBadgeType.LOWEST,
            confirmationsCount: 0,
            commentsCount: 0,
            expiresAt: null,
            createdAt: new Date('2026-01-10T00:00:00Z'),
            updatedAt: new Date('2026-01-10T00:00:00Z'),
            product,
            business,
            author,
          }),
        },
        user: { update: userUpdate },
      };

      const prisma = {
        $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) =>
          fn(tx),
        ),
      } as unknown as PrismaService;

      const productsService = {
        createInTx: jest.fn().mockResolvedValue(product),
      } as unknown as ProductsService;

      const businessesService = {
        createInTx: jest.fn().mockResolvedValue(business),
      } as unknown as BusinessesService;

      const service = new PriceReportsService(
        prisma,
        productsService,
        businessesService,
        {} as CommentsService,
      );

      const created = await service.create(
        {
          newProduct: { name: 'Aceite Carbonell 1L', categoryId: category.id },
          newBusiness: { name: 'Mercadona Chamberí', city: 'Madrid' },
          price: 6.45,
          previousPrice: 8.9,
        },
        author.id,
      );

      expect(created.badgeType).toBe(PriceBadgeType.LOWEST);
      expect(created.discountPercent).toBe(28);
      expect(created.price).toBe(6.45);
      expect(updateMany).toHaveBeenCalledTimes(2);
      expect(userUpdate).toHaveBeenNthCalledWith(1, {
        where: { id: author.id },
        data: {
          points: { increment: POINTS_PER_PRICE_REPORT },
          estimatedSaved: { increment: 2.45 },
        },
        select: { id: true, points: true, level: true },
      });
      expect(userUpdate).toHaveBeenNthCalledWith(2, {
        where: { id: author.id },
        data: { level: 2 },
      });
    });

    it('ignores superseded store reports when determining LOWEST and promotes cheapest rival if same store updates upward', async () => {
      const updateMany = jest.fn().mockResolvedValue({ count: 1 });
      const updateSingle = jest.fn().mockResolvedValue({});

      // Case A: biz1 posted 2.00 (old) and 5.00 (latest); biz2 posts 3.00 -> gets LOWEST
      const txBiz2 = {
        product: { findUnique: jest.fn().mockResolvedValue({ id: product.id }) },
        business: { findUnique: jest.fn().mockResolvedValue({ id: 'biz-2' }) },
        priceReport: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'rep-b1-new',
              businessId: 'biz-1',
              price: new Prisma.Decimal('5.00'),
              badgeType: PriceBadgeType.LOWEST,
              confirmationsCount: 0,
              createdAt: new Date('2026-01-05T00:00:00Z'),
            },
            {
              id: 'rep-b1-old',
              businessId: 'biz-1',
              price: new Prisma.Decimal('2.00'),
              badgeType: PriceBadgeType.NONE,
              confirmationsCount: 0,
              createdAt: new Date('2026-01-01T00:00:00Z'),
            },
          ]),
          updateMany,
          update: updateSingle,
          create: jest.fn().mockImplementation(async ({ data }) => ({
            id: 'rep-b2',
            ...data,
            price: new Prisma.Decimal(String(data.price)),
            previousPrice: null,
            createdAt: new Date('2026-01-06T00:00:00Z'),
            updatedAt: new Date('2026-01-06T00:00:00Z'),
            product,
            business: { ...business, id: 'biz-2', name: 'Rival' },
            author,
          })),
        },
        user: {
          update: jest.fn().mockResolvedValue({ id: author.id, points: 20, level: 1 }),
        },
      };

      const svcA = new PriceReportsService(
        {
          $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) =>
            fn(txBiz2),
          ),
        } as unknown as PrismaService,
        {} as ProductsService,
        {} as BusinessesService,
        {} as CommentsService,
      );

      const resA = await svcA.create(
        { productId: product.id, businessId: 'biz-2', price: 3.0 },
        author.id,
      );
      expect(resA.badgeType).toBe(PriceBadgeType.LOWEST);
      expect(updateMany).toHaveBeenCalledTimes(2);

      // Case B: biz1 had 2.00 (LOWEST), biz2 had 3.00 (NONE), biz1 updates to 5.00 ->
      // old 2.00 is demoted, new 5.00 is NONE, biz2 3.00 is promoted to LOWEST
      const updateManyB = jest.fn().mockResolvedValue({ count: 1 });
      const updateB = jest.fn().mockResolvedValue({});
      const txBiz1Upward = {
        product: { findUnique: jest.fn().mockResolvedValue({ id: product.id }) },
        business: { findUnique: jest.fn().mockResolvedValue({ id: 'biz-1' }) },
        priceReport: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'rep-b2',
              businessId: 'biz-2',
              price: new Prisma.Decimal('3.00'),
              badgeType: PriceBadgeType.NONE,
              confirmationsCount: 1,
              createdAt: new Date('2026-01-04T00:00:00Z'),
            },
            {
              id: 'rep-b1-old',
              businessId: 'biz-1',
              price: new Prisma.Decimal('2.00'),
              badgeType: PriceBadgeType.LOWEST,
              confirmationsCount: 0,
              createdAt: new Date('2026-01-01T00:00:00Z'),
            },
          ]),
          updateMany: updateManyB,
          update: updateB,
          create: jest.fn().mockImplementation(async ({ data }) => ({
            id: 'rep-b1-new',
            ...data,
            price: new Prisma.Decimal(String(data.price)),
            previousPrice: null,
            createdAt: new Date('2026-01-06T00:00:00Z'),
            updatedAt: new Date('2026-01-06T00:00:00Z'),
            product,
            business: { ...business, id: 'biz-1' },
            author,
          })),
        },
        user: {
          update: jest.fn().mockResolvedValue({ id: author.id, points: 20, level: 1 }),
        },
      };

      const svcB = new PriceReportsService(
        {
          $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) =>
            fn(txBiz1Upward),
          ),
        } as unknown as PrismaService,
        {} as ProductsService,
        {} as BusinessesService,
        {} as CommentsService,
      );

      const resB = await svcB.create(
        { productId: product.id, businessId: 'biz-1', price: 5.0 },
        author.id,
      );
      expect(resB.badgeType).toBe(PriceBadgeType.NONE);
      expect(updateManyB).toHaveBeenCalledTimes(2);
      expect(updateB).toHaveBeenCalledWith({
        where: { id: 'rep-b2' },
        data: { badgeType: PriceBadgeType.LOWEST },
      });
    });
  });

  describe('toggleConfirm & toggleSave', () => {
    it('promotes badge to VERIFIED at >= 3 confirmations and demotes back when toggled below 3', async () => {
      const updateReport = jest.fn().mockResolvedValue({});
      const txPromote = {
        priceReport: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'rep-1',
            productId: product.id,
            badgeType: PriceBadgeType.LOWEST,
          }),
          update: updateReport,
        },
        priceConfirmation: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue({ id: 'conf-3' }),
          count: jest.fn().mockResolvedValue(3),
        },
      };

      const servicePromote = new PriceReportsService(
        {
          $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) =>
            fn(txPromote),
          ),
        } as unknown as PrismaService,
        {} as ProductsService,
        {} as BusinessesService,
        {} as CommentsService,
      );

      const promoteRes = await servicePromote.toggleConfirm('rep-1', author.id);
      expect(promoteRes).toEqual({
        isConfirmedByMe: true,
        confirmationsCount: 3,
        badgeType: PriceBadgeType.VERIFIED,
      });

      const txDemote = {
        priceReport: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'rep-1',
            productId: product.id,
            badgeType: PriceBadgeType.VERIFIED,
          }),
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'rep-1',
              businessId: business.id,
              price: new Prisma.Decimal('6.45'),
              confirmationsCount: 2,
              createdAt: new Date('2026-01-05T00:00:00Z'),
            },
          ]),
          update: updateReport,
        },
        priceConfirmation: {
          findUnique: jest.fn().mockResolvedValue({ id: 'conf-3' }),
          delete: jest.fn().mockResolvedValue({}),
          count: jest.fn().mockResolvedValue(2),
        },
      };

      const serviceDemote = new PriceReportsService(
        {
          $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) =>
            fn(txDemote),
          ),
        } as unknown as PrismaService,
        {} as ProductsService,
        {} as BusinessesService,
        {} as CommentsService,
      );

      const demoteRes = await serviceDemote.toggleConfirm('rep-1', author.id);
      expect(demoteRes).toEqual({
        isConfirmedByMe: false,
        confirmationsCount: 2,
        badgeType: PriceBadgeType.LOWEST,
      });

      // Superseded report demoting from VERIFIED must revert to NONE, not LOWEST
      const txSuperseded = {
        priceReport: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'rep-old',
            productId: product.id,
            badgeType: PriceBadgeType.VERIFIED,
          }),
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'rep-new',
              businessId: business.id,
              price: new Prisma.Decimal('5.00'),
              confirmationsCount: 0,
              createdAt: new Date('2026-01-06T00:00:00Z'),
            },
            {
              id: 'rep-old',
              businessId: business.id,
              price: new Prisma.Decimal('2.00'),
              confirmationsCount: 3,
              createdAt: new Date('2026-01-01T00:00:00Z'),
            },
          ]),
          update: updateReport,
        },
        priceConfirmation: {
          findUnique: jest.fn().mockResolvedValue({ id: 'conf-3' }),
          delete: jest.fn().mockResolvedValue({}),
          count: jest.fn().mockResolvedValue(2),
        },
      };

      const serviceSuperseded = new PriceReportsService(
        {
          $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) =>
            fn(txSuperseded),
          ),
        } as unknown as PrismaService,
        {} as ProductsService,
        {} as BusinessesService,
        {} as CommentsService,
      );

      const supersededRes = await serviceSuperseded.toggleConfirm('rep-old', author.id);
      expect(supersededRes).toEqual({
        isConfirmedByMe: false,
        confirmationsCount: 2,
        badgeType: PriceBadgeType.NONE,
      });
    });

    it('toggles saved state atomically and throws 404 when report missing', async () => {
      const txSave = {
        priceReport: { findUnique: jest.fn().mockResolvedValue({ id: 'rep-1' }) },
        savedPriceReport: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockResolvedValue({ id: 'save-1' }),
        },
      };

      const serviceSave = new PriceReportsService(
        {
          $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) =>
            fn(txSave),
          ),
        } as unknown as PrismaService,
        {} as ProductsService,
        {} as BusinessesService,
        {} as CommentsService,
      );

      await expect(serviceSave.toggleSave('rep-1', author.id)).resolves.toEqual({
        isSavedByMe: true,
      });

      const serviceMissing = new PriceReportsService(
        {
          $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) =>
            fn({ priceReport: { findUnique: jest.fn().mockResolvedValue(null) } }),
          ),
        } as unknown as PrismaService,
        {} as ProductsService,
        {} as BusinessesService,
        {} as CommentsService,
      );

      await expect(
        serviceMissing.toggleSave('missing', author.id),
      ).rejects.toThrow(NotFoundException);

      // Concurrent P2002 retry in toggleSave
      const p2002 = new Prisma.PrismaClientKnownRequestError('Unique', {
        code: 'P2002',
        clientVersion: '6.19.3',
      });
      const retryTx = jest
        .fn()
        .mockRejectedValueOnce(p2002)
        .mockResolvedValueOnce({ isSavedByMe: false });
      const serviceRetry = new PriceReportsService(
        { $transaction: retryTx } as unknown as PrismaService,
        {} as ProductsService,
        {} as BusinessesService,
        {} as CommentsService,
      );
      await expect(serviceRetry.toggleSave('rep-1', author.id)).resolves.toEqual({
        isSavedByMe: false,
      });
      expect(retryTx).toHaveBeenCalledTimes(2);
    });
  });
});
