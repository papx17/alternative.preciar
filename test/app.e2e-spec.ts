import { INestApplication } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test, TestingModule } from '@nestjs/testing';
import {
  PriceBadgeType,
  PriceReportStatus,
  Prisma,
  UserRole,
} from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

const PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  0x49, 0x48, 0x44, 0x52,
]);

function createStatefulPrismaMock() {
  const categories = [
    { id: '11111111-1111-4111-8111-111111111101', slug: 'mercancia', name: 'Mercancía', icon: 'inventory_2', sortOrder: 1 },
    { id: '11111111-1111-4111-8111-111111111102', slug: 'viveres', name: 'Víveres', icon: 'shopping_basket', sortOrder: 2 },
    { id: '11111111-1111-4111-8111-111111111103', slug: 'servicios', name: 'Servicios', icon: 'build', sortOrder: 3 },
    { id: '11111111-1111-4111-8111-111111111104', slug: 'productos', name: 'Productos', icon: 'devices', sortOrder: 4 },
    { id: '11111111-1111-4111-8111-111111111105', slug: 'repuestos', name: 'Repuestos', icon: 'settings', sortOrder: 5 },
    { id: '11111111-1111-4111-8111-111111111106', slug: 'comida', name: 'Comida', icon: 'restaurant', sortOrder: 6 },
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

  const priceReports = [
    {
      id: '55555555-5555-4555-8555-555555555501',
      productId: '44444444-4444-4444-8444-444444444401',
      businessId: '33333333-3333-4333-8333-333333333304',
      authorId: users[0].id,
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
      createdAt: new Date('2026-01-04T00:00:00Z'),
      updatedAt: new Date('2026-01-04T00:00:00Z'),
      product: {
        id: '44444444-4444-4444-8444-444444444401',
        name: 'Aceite de oliva virgen extra Carbonell 1L',
        brand: 'Carbonell',
        unitLabel: '1L',
        imageUrl: null,
        category: {
          id: categories[1].id,
          slug: categories[1].slug,
          name: categories[1].name,
          icon: categories[1].icon,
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
      author: {
        id: users[0].id,
        displayName: users[0].displayName,
        initials: users[0].initials,
        avatarUrl: null,
        level: users[0].level,
      },
    },
  ];

  const comments = [
    {
      id: '66666666-6666-4666-8666-666666666602',
      priceReportId: priceReports[0].id,
      authorId: users[0].id,
      parentId: null,
      body: 'Confirmado en tienda hoy.',
      likesCount: 1,
      createdAt: new Date('2026-01-05T00:00:00Z'),
      priceReport: {
        id: priceReports[0].id,
        productId: priceReports[0].productId,
        price: new Prisma.Decimal('6.45'),
        currencyCode: 'USD',
        product: {
          id: priceReports[0].product.id,
          name: priceReports[0].product.name,
          unitLabel: priceReports[0].product.unitLabel,
        },
        business: {
          id: priceReports[0].business.id,
          name: priceReports[0].business.name,
          city: priceReports[0].business.city,
        },
      },
    },
  ];

  const savedReports = [
    {
      id: '88888888-8888-4888-8888-888888888801',
      priceReportId: priceReports[0].id,
      userId: users[0].id,
      createdAt: new Date('2026-01-06T00:00:00Z'),
      priceReport: priceReports[0],
    },
  ];

  let dbHealthy = true;
  const mediaAssets: Array<{
    id: string;
    filename: string;
    mimeType: string;
    sizeBytes: number;
    data: Uint8Array;
    createdAt: Date;
  }> = [];

  return {
    setDbHealthy: (value: boolean) => {
      dbHealthy = value;
    },
    $connect: jest.fn().mockResolvedValue(undefined),
    $disconnect: jest.fn().mockResolvedValue(undefined),
    $queryRaw: jest.fn().mockImplementation(async () => {
      if (!dbHealthy) {
        throw new Error('DB down');
      }
      return [{ '?column?': 1 }];
    }),
    category: {
      findMany: jest.fn().mockImplementation(async () =>
        [...categories].sort((a, b) => a.sortOrder - b.sortOrder),
      ),
    },
    user: {
      findMany: jest.fn().mockImplementation(async ({ where }: { where?: { isDemo?: boolean } }) => {
        if (where?.isDemo !== undefined) {
          return users.filter((u) => u.isDemo === where.isDemo);
        }
        return users;
      }),
      findFirst: jest.fn().mockImplementation(async ({ where }: { where?: { id?: string; isDemo?: boolean } }) => {
        return (
          users.find(
            (u) =>
              (where?.id === undefined || u.id === where.id) &&
              (where?.isDemo === undefined || u.isDemo === where.isDemo),
          ) ?? null
        );
      }),
      findUnique: jest.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
        return users.find((u) => u.id === where.id) ?? null;
      }),
      update: jest.fn().mockImplementation(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const user = users.find((u) => u.id === where.id);
        if (!user) throw new Error('User not found');
        Object.assign(user, data, { updatedAt: new Date() });
        return user;
      }),
    },
    priceReport: {
      count: jest.fn().mockImplementation(async ({ where }: { where?: { authorId?: string } }) =>
        priceReports.filter((r) => !where?.authorId || r.authorId === where.authorId).length,
      ),
      findMany: jest.fn().mockImplementation(async ({ where }: { where?: { authorId?: string } }) =>
        priceReports.filter((r) => !where?.authorId || r.authorId === where.authorId),
      ),
    },
    comment: {
      count: jest.fn().mockImplementation(async ({ where }: { where?: { authorId?: string } }) =>
        comments.filter((c) => !where?.authorId || c.authorId === where.authorId).length,
      ),
      findMany: jest.fn().mockImplementation(async ({ where }: { where?: { authorId?: string } }) =>
        comments.filter((c) => !where?.authorId || c.authorId === where.authorId),
      ),
    },
    savedPriceReport: {
      count: jest.fn().mockImplementation(async ({ where }: { where?: { userId?: string } }) =>
        savedReports.filter((s) => !where?.userId || s.userId === where.userId).length,
      ),
      findMany: jest.fn().mockImplementation(async ({ where }: { where?: { userId?: string } }) =>
        savedReports.filter((s) => !where?.userId || s.userId === where.userId),
      ),
    },
    mediaAsset: {
      create: jest.fn().mockImplementation(
        async ({
          data,
        }: {
          data: {
            id: string;
            filename: string;
            mimeType: string;
            sizeBytes: number;
            data: Uint8Array;
          };
        }) => {
          const row = { ...data, createdAt: new Date() };
          mediaAssets.push(row);
          return row;
        },
      ),
      findUnique: jest.fn().mockImplementation(async ({ where }: { where: { id: string } }) => {
        return mediaAssets.find((m) => m.id === where.id) ?? null;
      }),
    },
  };
}

describe('Preciar API M1 (e2e)', () => {
  let app: INestApplication;
  let prismaMock: ReturnType<typeof createStatefulPrismaMock>;
  let tempUploadDir: string;
  const originalUploadDir = process.env.UPLOAD_DIR;

  beforeAll(async () => {
    tempUploadDir = fs.mkdtempSync(
      path.join(process.cwd(), '.tmp-e2e-uploads-'),
    );
    process.env.UPLOAD_DIR = tempUploadDir;

    prismaMock = createStatefulPrismaMock();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    const expressApp = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(expressApp);
    await expressApp.init();
    app = expressApp;
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    if (originalUploadDir === undefined) {
      delete process.env.UPLOAD_DIR;
    } else {
      process.env.UPLOAD_DIR = originalUploadDir;
    }
    fs.rmSync(tempUploadDir, { recursive: true, force: true });
  });

  it('GET /api/docs-json serves Swagger OpenAPI spec outside /api/v1 prefix', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);

    expect(res.body.openapi).toBeDefined();
    expect(res.body.info?.title).toBe('Preciar API');
    expect(res.body.paths?.['/api/v1/health']).toBeDefined();
  });

  it('GET /api/v1/health returns 200 ok and 503 when DB fails', async () => {
    const okRes = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(200);
    expect(okRes.body).toEqual(
      expect.objectContaining({
        status: 'ok',
        db: 'connected',
      }),
    );

    prismaMock.setDbHealthy(false);
    const errRes = await request(app.getHttpServer())
      .get('/api/v1/health')
      .expect(503);
    expect(errRes.body).toEqual(
      expect.objectContaining({
        status: 'error',
        db: 'disconnected',
      }),
    );
    prismaMock.setDbHealthy(true);
  });

  it('GET /api/v1/categories returns 6 ordered categories', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/categories')
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(6);
    expect(res.body.map((c: { slug: string }) => c.slug)).toEqual([
      'mercancia',
      'viveres',
      'servicios',
      'productos',
      'repuestos',
      'comida',
    ]);
  });

  it('Auth flow: demo-users -> demo-session -> auth/me (plus 401/404)', async () => {
    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);

    const demoUsersRes = await request(app.getHttpServer())
      .get('/api/v1/auth/demo-users')
      .expect(200);
    expect(demoUsersRes.body).toHaveLength(3);
    const lauraId = demoUsersRes.body[0].id;

    await request(app.getHttpServer())
      .post('/api/v1/auth/demo-session')
      .send({ userId: '22222222-2222-4222-8222-999999999999' })
      .expect(404);

    const sessionRes = await request(app.getHttpServer())
      .post('/api/v1/auth/demo-session')
      .send({ userId: lauraId })
      .expect(200);

    expect(typeof sessionRes.body.accessToken).toBe('string');
    expect(typeof sessionRes.body.user.estimatedSaved).toBe('number');
    expect(sessionRes.body.user.estimatedSaved).toBe(312);

    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${sessionRes.body.accessToken}`)
      .expect(200);

    expect(meRes.body.id).toBe(lauraId);
    expect(meRes.body.stats).toEqual({
      pricesCount: 1,
      commentsCount: 1,
      savedCount: 1,
      estimatedSaved: 312,
    });
  });

  it('Users activity & preferences: Decimal serialization, whitelist stripping, and 400 validation', async () => {
    const sessionRes = await request(app.getHttpServer())
      .post('/api/v1/auth/demo-session')
      .send({})
      .expect(200);
    const token = sessionRes.body.accessToken as string;

    const activityRes = await request(app.getHttpServer())
      .get('/api/v1/users/me/activity')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(typeof activityRes.body.stats.estimatedSaved).toBe('number');
    expect(typeof activityRes.body.sharedPrices[0].price).toBe('number');
    expect(typeof activityRes.body.sharedPrices[0].previousPrice).toBe('number');
    expect(typeof activityRes.body.sharedPrices[0].business.ratingAvg).toBe(
      'number',
    );
    expect(typeof activityRes.body.comments[0].priceReport.price).toBe(
      'number',
    );
    expect(activityRes.body.savedPrices[0].id).toBe(
      '55555555-5555-4555-8555-555555555501',
    );
    expect(typeof activityRes.body.savedPrices[0].price).toBe('number');

    await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ currencyCode: 'INVALID' })
      .expect(400);

    const patchRes = await request(app.getHttpServer())
      .patch('/api/v1/users/me')
      .set('Authorization', `Bearer ${token}`)
      .send({
        city: '  Barcelona ',
        currencyCode: ' eur ',
        role: 'ADMIN',
      })
      .expect(200);

    expect(patchRes.body.city).toBe('Barcelona');
    expect(patchRes.body.currencyCode).toBe('EUR');
    expect(patchRes.body.role).toBe('USER');
  });

  it('Uploads image: 401 unauthenticated, 400 spoofed magic bytes, 201 + GET /uploads/<file>', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/uploads/image')
      .attach('file', PNG_BUFFER, {
        filename: 'proof.png',
        contentType: 'image/png',
      })
      .expect(401);

    const sessionRes = await request(app.getHttpServer())
      .post('/api/v1/auth/demo-session')
      .send({})
      .expect(200);
    const token = sessionRes.body.accessToken as string;

    await request(app.getHttpServer())
      .post('/api/v1/uploads/image')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('not-a-jpeg'), {
        filename: 'fake.jpg',
        contentType: 'image/jpeg',
      })
      .expect(400);

    const uploadRes = await request(app.getHttpServer())
      .post('/api/v1/uploads/image')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', PNG_BUFFER, {
        filename: 'proof.png',
        contentType: 'image/png',
      })
      .expect(201);

    expect(uploadRes.body.url).toMatch(/^\/uploads\/.+\.png$/);

    const staticRes = await request(app.getHttpServer())
      .get(uploadRes.body.url)
      .expect(200);
    expect(Buffer.compare(staticRes.body, PNG_BUFFER)).toBe(0);

    const blobRes = await request(app.getHttpServer())
      .post('/api/v1/uploads/blob')
      .set('Authorization', `Bearer ${token}`)
      .send({
        data: `data:image/png;base64,${PNG_BUFFER.toString('base64')}`,
        filename: 'blob-proof.png',
      })
      .expect(201);

    expect(blobRes.body.url).toMatch(/^\/uploads\/.+\.png$/);
    const apiBlobGetRes = await request(app.getHttpServer())
      .get(`/api/v1${blobRes.body.url}`)
      .expect(200);
    expect(Buffer.compare(apiBlobGetRes.body, PNG_BUFFER)).toBe(0);
  });
});
