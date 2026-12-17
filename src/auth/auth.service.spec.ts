import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthProvider, Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { OAuthStateService } from './oauth-state.service';

describe('AuthService', () => {
  const sampleUser = {
    id: '22222222-2222-4222-8222-222222222201',
    displayName: 'Laura M.',
    initials: 'LM',
    email: 'laura.demo@preciar.app',
    isEmailVerified: false,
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

  let prismaMock: {
    user: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    authIdentity: { create: jest.Mock; findUnique: jest.Mock };
    priceReport: { count: jest.Mock };
    comment: { count: jest.Mock };
    savedPriceReport: { count: jest.Mock };
    $transaction: jest.Mock;
  };
  let jwtMock: { signAsync: jest.Mock };
  let configMock: { get: jest.Mock };
  let service: AuthService;

  beforeEach(() => {
    prismaMock = {
      user: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      authIdentity: { create: jest.fn(), findUnique: jest.fn() },
      priceReport: { count: jest.fn() },
      comment: { count: jest.fn() },
      savedPriceReport: { count: jest.fn() },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) =>
        cb(prismaMock),
      ),
    };
    jwtMock = {
      signAsync: jest.fn().mockResolvedValue('signed-jwt-token'),
    };
    configMock = {
      get: jest.fn((key: string) =>
        key === 'DEFAULT_CURRENCY' ? 'USD' : undefined,
      ),
    };

    service = new AuthService(
      prismaMock as unknown as PrismaService,
      jwtMock as unknown as JwtService,
      configMock as unknown as ConfigService,
    );
  });

  it('lists demo users ordered by level desc and points desc', async () => {
    prismaMock.user.findMany.mockResolvedValue([sampleUser]);

    const users = await service.getDemoUsers();

    expect(prismaMock.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { isDemo: true },
        orderBy: [{ level: 'desc' }, { points: 'desc' }],
      }),
    );
    expect(users).toHaveLength(1);
  });

  it('issues a JWT and serializes estimatedSaved as number for explicit demo userId', async () => {
    prismaMock.user.findFirst.mockResolvedValue(sampleUser);

    const session = await service.createDemoSession({ userId: sampleUser.id });

    expect(session.accessToken).toBe('signed-jwt-token');
    expect(typeof session.user.estimatedSaved).toBe('number');
    expect(session.user.estimatedSaved).toBe(312);
    expect(jwtMock.signAsync).toHaveBeenCalledWith({
      sub: sampleUser.id,
      isDemo: true,
      role: UserRole.USER,
    });
  });

  it('throws NotFoundException when explicit userId does not exist', async () => {
    prismaMock.user.findFirst.mockResolvedValue(null);

    await expect(
      service.createDemoSession({
        userId: '22222222-2222-4222-8222-999999999999',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('creates a default guest user when no demo users exist and userId is omitted', async () => {
    const guestUser = {
      ...sampleUser,
      id: '22222222-2222-4222-8222-222222222299',
      displayName: 'Invitado',
      initials: 'IN',
      estimatedSaved: new Prisma.Decimal('0'),
    };
    prismaMock.user.findFirst.mockResolvedValue(null);
    prismaMock.user.create.mockResolvedValue(guestUser);
    prismaMock.authIdentity.create.mockResolvedValue({});

    const session = await service.createDemoSession({});

    expect(prismaMock.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          displayName: 'Invitado',
          currencyCode: 'USD',
          isDemo: true,
        }),
      }),
    );
    expect(session.user.displayName).toBe('Invitado');
    expect(session.user.estimatedSaved).toBe(0);
  });

  it('returns profile with aggregated stats and numeric estimatedSaved in getMe', async () => {
    prismaMock.user.findUnique.mockResolvedValue(sampleUser);
    prismaMock.priceReport.count.mockResolvedValue(5);
    prismaMock.comment.count.mockResolvedValue(8);
    prismaMock.savedPriceReport.count.mockResolvedValue(3);

    const me = await service.getMe(sampleUser.id);

    expect(me.stats).toEqual({
      pricesCount: 5,
      commentsCount: 8,
      savedCount: 3,
      estimatedSaved: 312,
    });
    expect(typeof me.estimatedSaved).toBe('number');
    expect(typeof me.stats.estimatedSaved).toBe('number');
  });

  it('registers an email/password account and verifies login with scrypt hash', async () => {
    const registeredUser = {
      ...sampleUser,
      id: '22222222-2222-4222-8222-222222222301',
      displayName: 'María González',
      initials: 'MG',
      email: 'maria@ejemplo.com',
      isDemo: false,
    };
    let storedHash = '';
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.authIdentity.findUnique.mockResolvedValueOnce(null);
    prismaMock.user.create.mockResolvedValue(registeredUser);
    prismaMock.authIdentity.create.mockImplementation(
      async ({ data }: { data: { passwordHash: string } }) => {
        storedHash = data.passwordHash;
        return data;
      },
    );

    const reg = await service.register({
      displayName: 'María González',
      email: 'maria@ejemplo.com',
      password: 'MiClaveSegura123',
      locale: 'es',
    });

    expect(reg.user.isDemo).toBe(false);
    expect(storedHash.startsWith('scrypt$')).toBe(true);

    prismaMock.authIdentity.findUnique.mockResolvedValueOnce({
      passwordHash: storedHash,
      user: registeredUser,
    });
    const logged = await service.login({
      email: 'maria@ejemplo.com',
      password: 'MiClaveSegura123',
    });
    expect(logged.accessToken).toBe('signed-jwt-token');
    expect(logged.user.id).toBe(registeredUser.id);
  });

  it('signs in or links via social provider (Google/Facebook/Apple)', async () => {
    const socialUser = {
      ...sampleUser,
      id: '22222222-2222-4222-8222-222222222302',
      displayName: 'Carlos Gómez',
      initials: 'CG',
      email: 'carlos@gmail.com',
      isDemo: false,
    };
    prismaMock.authIdentity.findUnique.mockResolvedValue(null);
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.create.mockResolvedValue(socialUser);
    prismaMock.authIdentity.create.mockResolvedValue({});

    const res = await service.socialLogin({
      provider: 'GOOGLE',
      email: 'carlos@gmail.com',
      displayName: 'Carlos Gómez',
    });

    expect(res.accessToken).toBe('signed-jwt-token');
    expect(res.user.email).toBe('carlos@gmail.com');
    expect(prismaMock.authIdentity.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          provider: 'GOOGLE',
          providerUserId: 'carlos@gmail.com',
        }),
      }),
    );
  });

  it('creates a new verified user via handleOAuthCallback', async () => {
    const oauthUser = {
      ...sampleUser,
      id: '22222222-2222-4222-8222-222222222401',
      displayName: 'Ana López',
      initials: 'AL',
      email: 'ana@gmail.com',
      isEmailVerified: true,
      avatarUrl: 'https://example.com/ana.jpg',
      isDemo: false,
    };
    prismaMock.authIdentity.findUnique.mockResolvedValue(null);
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.create.mockResolvedValue(oauthUser);
    prismaMock.authIdentity.create.mockResolvedValue({});

    const session = await service.handleOAuthCallback({
      provider: 'GOOGLE',
      providerUserId: 'google-sub-123',
      email: 'ana@gmail.com',
      isEmailVerified: true,
      displayName: 'Ana López',
      avatarUrl: 'https://example.com/ana.jpg',
    });

    expect(session.accessToken).toBe('signed-jwt-token');
    expect(session.user.isEmailVerified).toBe(true);
    expect(prismaMock.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: 'ana@gmail.com',
          isEmailVerified: true,
          isDemo: false,
        }),
      }),
    );
    expect(prismaMock.authIdentity.create).toHaveBeenCalledWith({
      data: {
        userId: oauthUser.id,
        provider: AuthProvider.GOOGLE,
        providerUserId: 'google-sub-123',
      },
    });
  });

  it('links GitHub OAuth to an existing Google user sharing the same email without duplicates', async () => {
    const existingGoogleUser = {
      ...sampleUser,
      id: '22222222-2222-4222-8222-222222222402',
      displayName: 'Ana López',
      initials: 'AL',
      email: 'ana@gmail.com',
      isEmailVerified: true,
      isDemo: false,
    };
    prismaMock.authIdentity.findUnique.mockResolvedValue(null);
    prismaMock.user.findUnique.mockResolvedValue(existingGoogleUser);
    prismaMock.authIdentity.create.mockResolvedValue({});

    const session = await service.handleOAuthCallback({
      provider: 'GITHUB',
      providerUserId: 'gh-998877',
      email: 'ana@gmail.com',
      isEmailVerified: true,
      displayName: 'ana-dev',
    });

    expect(prismaMock.user.create).not.toHaveBeenCalled();
    expect(prismaMock.authIdentity.create).toHaveBeenCalledWith({
      data: {
        userId: existingGoogleUser.id,
        provider: AuthProvider.GITHUB,
        providerUserId: 'gh-998877',
      },
    });
    expect(session.user.id).toBe(existingGoogleUser.id);
  });

  it('throws EMAIL_REQUIRED when OAuth provider returns no email', async () => {
    await expect(
      service.handleOAuthCallback({
        provider: 'GITHUB',
        providerUserId: 'gh-no-email',
        displayName: 'Private User',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('OAuthStateService', () => {
  const configMock = {
    get: jest.fn((key: string) => {
      if (key === 'JWT_SECRET') return 'test-secret-for-csrf';
      if (key === 'FRONTEND_URL') return 'http://localhost:8081';
      if (key === 'MOBILE_APP_SCHEME') return 'preciar';
      return undefined;
    }),
  } as unknown as ConfigService;

  const stateService = new OAuthStateService(configMock);

  it('creates and verifies valid CSRF state with matching cookie nonce', () => {
    const { state, nonce } = stateService.createState(
      'http://localhost:8081/auth/callback',
    );
    const verified = stateService.verifyState(state, nonce);
    expect(verified.redirectUri).toBe('http://localhost:8081/auth/callback');
  });

  it('accepts mobile deep link redirectUri matching MOBILE_APP_SCHEME', () => {
    const { state, nonce } = stateService.createState('preciar://auth/callback');
    const verified = stateService.verifyState(state, nonce);
    expect(verified.redirectUri).toBe('preciar://auth/callback');
  });

  it('rejects tampered state or mismatched cookie nonce', () => {
    const { state, nonce } = stateService.createState();
    expect(() => stateService.verifyState(state, 'wrong-nonce')).toThrow(
      UnauthorizedException,
    );
    expect(() => stateService.verifyState(`${state}tampered`, nonce)).toThrow(
      UnauthorizedException,
    );
  });
});
