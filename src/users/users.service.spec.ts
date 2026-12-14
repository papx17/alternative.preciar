import { PriceBadgeType, PriceReportStatus, Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';

describe('UsersService', () => {
  const userId = '22222222-2222-4222-8222-222222222201';

  const mockUser = {
    id: userId,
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
  };

  const mockPriceReport = {
    id: '55555555-5555-4555-8555-555555555501',
    productId: '44444444-4444-4444-8444-444444444401',
    businessId: '33333333-3333-4333-8333-333333333304',
    authorId: userId,
    price: new Prisma.Decimal('6.45'),
    previousPrice: new Prisma.Decimal('8.90'),
    currencyCode: 'USD',
    discountPercent: 28,
    proofImageUrl: null,
    notes: 'Pasillo 4',
    status: PriceReportStatus.ACTIVE,
    badgeType: PriceBadgeType.VERIFIED,
    confirmationsCount: 4,
    commentsCount: 3,
    expiresAt: null,
    createdAt: new Date('2026-01-02T00:00:00Z'),
    updatedAt: new Date('2026-01-02T00:00:00Z'),
    product: {
      id: '44444444-4444-4444-8444-444444444401',
      name: 'Aceite Carbonell 1L',
      brand: 'Carbonell',
      unitLabel: '1L',
      imageUrl: null,
      category: {
        id: '11111111-1111-4111-8111-111111111102',
        slug: 'viveres',
        name: 'Víveres',
        icon: 'shopping_basket',
      },
    },
    business: {
      id: '33333333-3333-4333-8333-333333333304',
      name: 'Mercadona Chamberí',
      slug: 'mercadona-chamberi',
      city: 'Madrid',
      neighborhood: 'Chamberí',
      isVerified: true,
      ratingAvg: new Prisma.Decimal('4.50'),
      deliveryFee: new Prisma.Decimal('3.90'),
      freeDeliveryThreshold: new Prisma.Decimal('50.00'),
    },
  };

  it('serializes every Decimal value in getActivity as JSON number', async () => {
    const prismaMock = {
      user: {
        findUnique: jest.fn().mockResolvedValue(mockUser),
      },
      priceReport: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([mockPriceReport]),
      },
      comment: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockResolvedValue([
          {
            id: '66666666-6666-4666-8666-666666666602',
            priceReportId: mockPriceReport.id,
            authorId: userId,
            parentId: null,
            body: 'Stock disponible',
            likesCount: 2,
            createdAt: new Date('2026-01-03T00:00:00Z'),
            priceReport: {
              id: mockPriceReport.id,
              productId: mockPriceReport.productId,
              price: new Prisma.Decimal('6.45'),
              currencyCode: 'USD',
              product: {
                id: mockPriceReport.productId,
                name: 'Aceite Carbonell 1L',
                unitLabel: '1L',
              },
              business: {
                id: mockPriceReport.businessId,
                name: 'Mercadona Chamberí',
                city: 'Madrid',
              },
            },
          },
        ]),
      },
      savedPriceReport: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'saved-1',
            priceReportId: mockPriceReport.id,
            createdAt: new Date('2026-01-04T00:00:00Z'),
            priceReport: {
              ...mockPriceReport,
              previousPrice: null,
              business: {
                ...mockPriceReport.business,
                deliveryFee: null,
                freeDeliveryThreshold: null,
              },
              author: {
                id: userId,
                displayName: 'Laura M.',
                initials: 'LM',
                avatarUrl: null,
                level: 4,
              },
            },
          },
        ]),
      },
    } as unknown as PrismaService;

    const service = new UsersService(prismaMock);
    const activity = await service.getActivity(userId);

    expect(activity.stats).toEqual({
      pricesCount: 1,
      commentsCount: 1,
      estimatedSaved: 312,
    });
    expect(typeof activity.stats.estimatedSaved).toBe('number');
    expect(activity.sharedPrices[0].price).toBe(6.45);
    expect(typeof activity.sharedPrices[0].price).toBe('number');
    expect(activity.sharedPrices[0].previousPrice).toBe(8.9);
    expect(activity.sharedPrices[0].business.ratingAvg).toBe(4.5);
    expect(activity.sharedPrices[0].business.deliveryFee).toBe(3.9);
    expect(activity.sharedPrices[0].business.freeDeliveryThreshold).toBe(50);
    expect(activity.comments[0].priceReport.price).toBe(6.45);
    expect(activity.savedPrices[0].id).toBe(mockPriceReport.id);
    expect(activity.savedPrices[0].previousPrice).toBeNull();
    expect(activity.savedPrices[0].business.deliveryFee).toBeNull();
  });

  it('updates user preferences and returns serialized UserProfile', async () => {
    const updatedUser = {
      ...mockUser,
      city: 'Barcelona',
      currencyCode: 'EUR',
      locale: 'es',
    };
    const prismaMock = {
      user: {
        update: jest.fn().mockResolvedValue(updatedUser),
      },
    } as unknown as PrismaService;

    const service = new UsersService(prismaMock);
    const result = await service.updatePreferences(userId, {
      city: 'Barcelona',
      currencyCode: 'EUR',
    });

    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: { id: userId },
      data: { city: 'Barcelona', currencyCode: 'EUR' },
    });
    expect(result.city).toBe('Barcelona');
    expect(typeof result.estimatedSaved).toBe('number');
    expect(result.estimatedSaved).toBe(312);
  });
});
