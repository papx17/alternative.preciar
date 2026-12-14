import { PrismaService } from '../prisma/prisma.service';
import { CategoriesService } from './categories.service';

describe('CategoriesService', () => {
  it('queries categories ordered ascending by sortOrder', async () => {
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
    ];

    const prismaMock = {
      category: {
        findMany: jest.fn().mockResolvedValue(categories),
      },
    } as unknown as PrismaService;

    const service = new CategoriesService(prismaMock);
    const result = await service.findAll();

    expect(prismaMock.category.findMany).toHaveBeenCalledWith({
      orderBy: { sortOrder: 'asc' },
      select: {
        id: true,
        slug: true,
        name: true,
        icon: true,
        sortOrder: true,
      },
    });
    expect(result).toEqual(categories);
  });
});
