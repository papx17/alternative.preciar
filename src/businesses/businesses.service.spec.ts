import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BusinessesService } from './businesses.service';

describe('BusinessesService', () => {
  const sampleBusiness = {
    id: '33333333-3333-4333-8333-333333333301',
    name: 'Mercado San Antón Express',
    slug: 'mercado-san-anton-express',
    description: 'Puesto fresco',
    categoryId: null,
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
    reviewCount: 12,
    category: null,
  };

  it('filters delivery businesses and applies correct sort orders with Decimal serialization', async () => {
    const findMany = jest.fn().mockResolvedValue([sampleBusiness]);
    const prisma = {
      business: { findMany },
    } as unknown as PrismaService;
    const service = new BusinessesService(prisma);

    const delivery = await service.findAll({
      filter: 'delivery',
      city: 'Madrid',
      q: 'San Antón',
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          hasDelivery: true,
          city: { contains: 'Madrid', mode: 'insensitive' },
        }),
        orderBy: [
          { freeDeliveryAlways: 'desc' },
          { ratingAvg: 'desc' },
          { reviewCount: 'desc' },
        ],
      }),
    );
    expect(typeof delivery[0].ratingAvg).toBe('number');
    expect(delivery[0].ratingAvg).toBe(4.9);
    expect(typeof delivery[0].deliveryFee).toBe('number');
    expect(delivery[0].deliveryFee).toBe(0);

    await service.findAll({ filter: 'reviews' });
    expect(findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        orderBy: [
          { reviewCount: 'desc' },
          { ratingAvg: 'desc' },
          { name: 'asc' },
        ],
      }),
    );
  });

  it('generates unique slug with collision suffix (-2) and handles P2002 retry', async () => {
    const findUnique = jest
      .fn()
      .mockResolvedValueOnce({ id: 'existing-1' })
      .mockResolvedValueOnce(null);
    const create = jest.fn().mockResolvedValue({
      ...sampleBusiness,
      id: '33333333-3333-4333-8333-333333333399',
      name: 'Mercado San Antón Express',
      slug: 'mercado-san-anton-express-2',
    });

    const prisma = {
      business: { findUnique, create },
    } as unknown as PrismaService;
    const service = new BusinessesService(prisma);

    const created = await service.create({
      name: 'Mercado San Antón Express',
      city: 'Madrid',
    });

    expect(created.slug).toBe('mercado-san-anton-express-2');
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ slug: 'mercado-san-anton-express-2' }),
      }),
    );

    const p2002Error = new Prisma.PrismaClientKnownRequestError('Unique constraint', {
      code: 'P2002',
      clientVersion: '6.19.3',
    });
    const raceCreate = jest
      .fn()
      .mockRejectedValueOnce(p2002Error)
      .mockResolvedValueOnce({
        ...sampleBusiness,
        slug: 'tienda-demo-abc12',
      });
    const raceService = new BusinessesService({
      business: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: raceCreate,
      },
    } as unknown as PrismaService);

    const raceCreated = await raceService.create({
      name: 'Tienda Demo',
      city: 'Madrid',
    });
    expect(raceCreate).toHaveBeenCalledTimes(2);
    expect(raceCreated.slug).toBe('tienda-demo-abc12');
  });

  it('creates a review and atomically recomputes ratingAvg and reviewCount', async () => {
    const tx = {
      business: {
        findUnique: jest.fn().mockResolvedValue({ id: sampleBusiness.id }),
        update: jest.fn().mockResolvedValue({
          id: sampleBusiness.id,
          ratingAvg: new Prisma.Decimal('4.33'),
          reviewCount: 3,
        }),
      },
      businessReview: {
        create: jest.fn().mockResolvedValue({
          id: 'rev-1',
          businessId: sampleBusiness.id,
          authorId: 'user-1',
          rating: 4,
          comment: 'Muy buen servicio',
          isVerifiedPurchase: true,
          createdAt: new Date('2026-01-10T00:00:00Z'),
          author: {
            id: 'user-1',
            displayName: 'Laura M.',
            initials: 'LM',
            avatarUrl: null,
            level: 4,
          },
        }),
        aggregate: jest.fn().mockResolvedValue({
          _count: { id: 3 },
          _avg: { rating: 4.3333333 },
        }),
      },
    };

    const prisma = {
      $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) => fn(tx)),
    } as unknown as PrismaService;

    const service = new BusinessesService(prisma);
    const result = await service.createReview(
      sampleBusiness.id,
      { rating: 4, comment: 'Muy buen servicio', isVerifiedPurchase: true },
      'user-1',
    );

    expect(tx.business.update).toHaveBeenCalledWith({
      where: { id: sampleBusiness.id },
      data: { reviewCount: 3, ratingAvg: 4.33 },
      select: { id: true, ratingAvg: true, reviewCount: true },
    });
    expect(result.business).toEqual({
      id: sampleBusiness.id,
      ratingAvg: 4.33,
      reviewCount: 3,
    });
    expect(typeof result.business.ratingAvg).toBe('number');
  });

  it('throws 404 when getting or creating reviews for missing business', async () => {
    const prisma = {
      business: { findUnique: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn(async (fn: (t: unknown) => Promise<unknown>) =>
        fn({ business: { findUnique: jest.fn().mockResolvedValue(null) } }),
      ),
    } as unknown as PrismaService;
    const service = new BusinessesService(prisma);

    await expect(service.getReviews('missing')).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      service.createReview('missing', { rating: 5, comment: 'Ok' }, 'user-1'),
    ).rejects.toThrow(NotFoundException);
  });
});
