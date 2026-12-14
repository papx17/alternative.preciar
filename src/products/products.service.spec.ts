import { ConflictException, NotFoundException } from '@nestjs/common';
import { PriceBadgeType, PriceReportStatus, Prisma } from '@prisma/client';
import { CommentsService } from '../comments/comments.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProductsService } from './products.service';

describe('ProductsService', () => {
  const category = {
    id: '11111111-1111-4111-8111-111111111102',
    slug: 'viveres',
    name: 'Víveres',
    icon: 'shopping_basket',
    sortOrder: 2,
  };

  const makeBusiness = (id: string, name: string, rating = '4.50') => ({
    id,
    name,
    slug: name.toLowerCase().replace(/\s+/g, '-'),
    description: null,
    categoryId: category.id,
    city: 'Madrid',
    neighborhood: 'Centro',
    address: null,
    isOnline: false,
    isVerified: true,
    avatarUrl: null,
    coverUrl: null,
    hasDelivery: true,
    freeDeliveryAlways: false,
    freeDeliveryThreshold: new Prisma.Decimal('40.00'),
    deliveryFee: new Prisma.Decimal('2.99'),
    responseTimeLabel: null,
    ratingAvg: new Prisma.Decimal(rating),
    reviewCount: 5,
  });

  const author = {
    id: '22222222-2222-4222-8222-222222222201',
    displayName: 'Laura M.',
    initials: 'LM',
    avatarUrl: null,
    level: 4,
  };

  it('aggregates minPrice, avgPrice, and storesCount using latest active report per store', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        id: 'prod-1',
        name: 'Aceite Carbonell 1L',
        normalizedName: 'aceite carbonell 1l',
        brand: 'Carbonell',
        barcode: '8410010200015',
        unitLabel: '1L',
        imageUrl: null,
        categoryId: category.id,
        category,
        priceReports: [
          // Latest at b-1 is 6.45 (older 7.10 at b-1 should be ignored)
          { businessId: 'b-1', price: new Prisma.Decimal('6.45') },
          { businessId: 'b-1', price: new Prisma.Decimal('7.10') },
          { businessId: 'b-2', price: new Prisma.Decimal('6.95') },
        ],
      },
      {
        id: 'prod-0',
        name: 'Producto Sin Precios',
        normalizedName: 'producto sin precios',
        brand: null,
        barcode: null,
        unitLabel: null,
        imageUrl: null,
        categoryId: category.id,
        category,
        priceReports: [],
      },
    ]);

    const prisma = {
      product: { findMany },
    } as unknown as PrismaService;
    const commentsService = {
      getCommentTree: jest.fn(),
    } as unknown as CommentsService;
    const service = new ProductsService(prisma, commentsService);

    const results = await service.findAll({ q: 'Aceite', category: 'all' });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.not.objectContaining({ category: expect.anything() }),
      }),
    );
    expect(results).toHaveLength(2);
    expect(results[0].id).toBe('prod-1');
    expect(results[0].storesCount).toBe(2);
    expect(results[0].minPrice).toBe(6.45);
    expect(results[0].avgPrice).toBe(6.7);
    expect(results[1].storesCount).toBe(0);
    expect(results[1].minPrice).toBeNull();
    expect(results[1].avgPrice).toBeNull();
  });

  it('ignores todos category and handles UUID vs slug category filters', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const prisma = { product: { findMany } } as unknown as PrismaService;
    const service = new ProductsService(prisma, {} as CommentsService);

    await service.findAll({ category: 'todos' });
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: {} }),
    );

    await service.findAll({ category: 'viveres' });
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { category: { slug: 'viveres' } },
      }),
    );

    await service.findAll({ category: category.id });
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { categoryId: category.id },
      }),
    );
  });

  it('returns comparison sorted ascending with exact diffFromLowest, flags, and nested comments', async () => {
    const product = {
      id: 'prod-1',
      name: 'Aceite Carbonell 1L',
      normalizedName: 'aceite carbonell 1l',
      brand: 'Carbonell',
      barcode: null,
      unitLabel: '1L',
      imageUrl: null,
      categoryId: category.id,
      category,
    };

    const prisma = {
      product: { findUnique: jest.fn().mockResolvedValue(product) },
      priceReport: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'rep-2',
            productId: 'prod-1',
            businessId: 'b-2',
            authorId: author.id,
            price: new Prisma.Decimal('6.95'),
            previousPrice: new Prisma.Decimal('8.50'),
            currencyCode: 'USD',
            discountPercent: 18,
            proofImageUrl: null,
            notes: null,
            status: PriceReportStatus.ACTIVE,
            badgeType: PriceBadgeType.NONE,
            confirmationsCount: 1,
            commentsCount: 0,
            expiresAt: null,
            createdAt: new Date('2026-01-02T00:00:00Z'),
            updatedAt: new Date('2026-01-02T00:00:00Z'),
            business: makeBusiness('b-2', 'Carrefour'),
            author,
          },
          {
            id: 'rep-1',
            productId: 'prod-1',
            businessId: 'b-1',
            authorId: author.id,
            price: new Prisma.Decimal('6.45'),
            previousPrice: new Prisma.Decimal('8.90'),
            currencyCode: 'USD',
            discountPercent: 28,
            proofImageUrl: null,
            notes: 'Pasillo 4',
            status: PriceReportStatus.ACTIVE,
            badgeType: PriceBadgeType.VERIFIED,
            confirmationsCount: 4,
            commentsCount: 1,
            expiresAt: null,
            createdAt: new Date('2026-01-01T00:00:00Z'),
            updatedAt: new Date('2026-01-01T00:00:00Z'),
            business: makeBusiness('b-1', 'Mercadona'),
            author,
          },
        ]),
      },
      priceConfirmation: {
        findMany: jest.fn().mockResolvedValue([{ priceReportId: 'rep-1' }]),
      },
      savedPriceReport: {
        findMany: jest.fn().mockResolvedValue([{ priceReportId: 'rep-2' }]),
      },
    } as unknown as PrismaService;

    const getCommentTree = jest.fn().mockResolvedValue([{ id: 'c-1' }]);
    const service = new ProductsService(prisma, {
      getCommentTree,
    } as unknown as CommentsService);

    const res = await service.getComparison('prod-1', author.id);

    expect(res.comparisons.map((c) => c.priceReportId)).toEqual([
      'rep-1',
      'rep-2',
    ]);
    expect(res.comparisons[0].diffFromLowest).toBe(0);
    expect(res.comparisons[1].diffFromLowest).toBe(0.5);
    expect(typeof res.comparisons[0].price).toBe('number');
    expect(typeof res.comparisons[0].business.ratingAvg).toBe('number');
    expect(res.comparisons[0].isConfirmedByMe).toBe(true);
    expect(res.comparisons[0].isSavedByMe).toBe(false);
    expect(res.comparisons[1].isSavedByMe).toBe(true);
    expect(res.featuredReport?.priceReportId).toBe('rep-1');
    expect(res.comments).toEqual([{ id: 'c-1' }]);
    expect(getCommentTree).toHaveBeenCalledWith('rep-1', author.id);
  });

  it('creates product with normalizedName and throws 404/409 on missing category or duplicate barcode', async () => {
    const createMock = jest.fn().mockResolvedValue({
      id: 'prod-new',
      name: 'Café Nescafé',
      normalizedName: 'cafe nescafe',
      brand: 'Nescafé',
      barcode: '123456',
      unitLabel: '200g',
      imageUrl: null,
      categoryId: category.id,
      category,
    });

    const service = new ProductsService(
      {
        category: { findUnique: jest.fn().mockResolvedValue({ id: category.id }) },
        product: {
          findUnique: jest.fn().mockResolvedValue(null),
          create: createMock,
        },
      } as unknown as PrismaService,
      {} as CommentsService,
    );

    const created = await service.create({
      name: 'Café Nescafé',
      categoryId: category.id,
      brand: 'Nescafé',
      barcode: '123456',
      unitLabel: '200g',
    });

    expect(created.normalizedName).toBe('cafe nescafe');
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ normalizedName: 'cafe nescafe' }),
      }),
    );

    const missingCatService = new ProductsService(
      {
        category: { findUnique: jest.fn().mockResolvedValue(null) },
      } as unknown as PrismaService,
      {} as CommentsService,
    );
    await expect(
      missingCatService.create({ name: 'Test', categoryId: 'missing' }),
    ).rejects.toThrow(NotFoundException);

    const dupBarcodeService = new ProductsService(
      {
        category: { findUnique: jest.fn().mockResolvedValue({ id: category.id }) },
        product: { findUnique: jest.fn().mockResolvedValue({ id: 'existing' }) },
      } as unknown as PrismaService,
      {} as CommentsService,
    );
    await expect(
      dupBarcodeService.create({
        name: 'Test',
        categoryId: category.id,
        barcode: '123456',
      }),
    ).rejects.toThrow(ConflictException);
  });
});
