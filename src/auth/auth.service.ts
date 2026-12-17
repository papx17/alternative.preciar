import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthProvider, User } from '@prisma/client';
import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { toNumber } from '../common/utils/decimal.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  DemoUserSummary,
  JwtPayload,
  OAuthProfilePayload,
  OAuthProviderName,
  UserProfile,
  serializeUserProfile,
} from './auth.types';
import { DemoSessionDto } from './dto/demo-session.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { SocialLoginDto, SocialProviderInput } from './dto/social-login.dto';

export interface DemoSessionResponse {
  accessToken: string;
  user: UserProfile;
}

export interface AuthProvidersStatus {
  emailPassword: boolean;
  google: { enabled: boolean; clientIdConfigured: boolean };
  github: { enabled: boolean; clientIdConfigured: boolean };
  facebook: { enabled: boolean; appIdConfigured: boolean };
  apple: { enabled: boolean; clientIdConfigured: boolean };
}

export interface AuthMeResponse extends UserProfile {
  stats: {
    pricesCount: number;
    commentsCount: number;
    savedCount: number;
    estimatedSaved: number;
  };
}

interface VerifiedSocialIdentity {
  providerUserId: string;
  email?: string;
  displayName?: string;
  avatarUrl?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private buildInitials(displayName: string): string {
    const parts = displayName
      .trim()
      .split(/\s+/)
      .filter((p) => p.length > 0);
    if (parts.length === 0) return 'PR';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  private deriveNameFromEmail(email?: string): string | undefined {
    const local = email?.split('@')[0]?.trim();
    if (!local) return undefined;
    const words = local
      .replace(/[._-]+/g, ' ')
      .replace(/\d+/g, '')
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 0);
    if (words.length === 0) return undefined;
    return words
      .slice(0, 3)
      .map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  private hashPassword(password: string): string {
    const salt = randomBytes(16).toString('hex');
    const derived = scryptSync(password, salt, 64).toString('hex');
    return `scrypt$${salt}$${derived}`;
  }

  private verifyPassword(password: string, storedHash: string): boolean {
    const [scheme, salt, hashHex] = storedHash.split('$');
    if (scheme !== 'scrypt' || !salt || !hashHex) {
      return false;
    }
    const derived = scryptSync(password, salt, 64);
    const expected = Buffer.from(hashHex, 'hex');
    if (derived.length !== expected.length) {
      return false;
    }
    return timingSafeEqual(derived, expected);
  }

  private async issueSession(user: User): Promise<DemoSessionResponse> {
    const payload: JwtPayload = {
      sub: user.id,
      isDemo: user.isDemo,
      role: user.role,
    };
    const accessToken = await this.jwtService.signAsync(payload);
    return {
      accessToken,
      user: serializeUserProfile(user),
    };
  }

  getProviders(): AuthProvidersStatus {
    return {
      emailPassword: true,
      google: {
        enabled: true,
        clientIdConfigured: Boolean(
          this.configService.get<string>('GOOGLE_CLIENT_ID')?.trim() &&
            this.configService.get<string>('GOOGLE_CLIENT_SECRET')?.trim(),
        ),
      },
      github: {
        enabled: true,
        clientIdConfigured: Boolean(
          this.configService.get<string>('GITHUB_CLIENT_ID')?.trim() &&
            this.configService.get<string>('GITHUB_CLIENT_SECRET')?.trim(),
        ),
      },
      facebook: {
        enabled: true,
        appIdConfigured: Boolean(
          this.configService.get<string>('FACEBOOK_APP_ID')?.trim() &&
            this.configService.get<string>('FACEBOOK_APP_SECRET')?.trim(),
        ),
      },
      apple: {
        enabled: false,
        clientIdConfigured: false,
      },
    };
  }

  async getDemoUsers(): Promise<DemoUserSummary[]> {
    return this.prisma.user.findMany({
      where: { isDemo: true },
      orderBy: [{ level: 'desc' }, { points: 'desc' }],
      select: {
        id: true,
        displayName: true,
        initials: true,
        avatarUrl: true,
        city: true,
        neighborhood: true,
        level: true,
        points: true,
        currencyCode: true,
        locale: true,
        isDemo: true,
      },
    });
  }

  async createDemoSession(dto: DemoSessionDto): Promise<DemoSessionResponse> {
    let user = dto.userId
      ? await this.prisma.user.findFirst({
          where: { id: dto.userId, isDemo: true },
        })
      : await this.prisma.user.findFirst({
          where: { isDemo: true },
          orderBy: [{ level: 'desc' }, { createdAt: 'asc' }],
        });

    if (dto.userId && !user) {
      throw new NotFoundException(`Demo user ${dto.userId} not found`);
    }

    if (!user) {
      const defaultCurrency =
        this.configService.get<string>('DEFAULT_CURRENCY') || 'USD';
      user = await this.prisma.user.create({
        data: {
          displayName: 'Invitado',
          initials: 'IN',
          city: 'Ciudad Principal',
          currencyCode: defaultCurrency,
          locale: 'es',
          isDemo: true,
        },
      });

      await this.prisma.authIdentity.create({
        data: {
          userId: user.id,
          provider: AuthProvider.DEMO,
          providerUserId: user.id,
        },
      });
    }

    return this.issueSession(user);
  }

  async register(dto: RegisterDto): Promise<DemoSessionResponse> {
    const email = dto.email.trim().toLowerCase();
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });
    const existingIdentity = await this.prisma.authIdentity.findUnique({
      where: {
        provider_providerUserId: {
          provider: AuthProvider.EMAIL,
          providerUserId: email,
        },
      },
    });

    if (existingUser || existingIdentity) {
      throw new ConflictException(
        'Ya existe una cuenta registrada con este correo electrónico',
      );
    }

    const defaultCurrency =
      dto.currencyCode ||
      this.configService.get<string>('DEFAULT_CURRENCY') ||
      'USD';
    const passwordHash = this.hashPassword(dto.password);

    const createdUser = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          displayName: dto.displayName.trim(),
          initials: this.buildInitials(dto.displayName),
          email,
          city: dto.city?.trim() || 'Ciudad Principal',
          currencyCode: defaultCurrency,
          locale: dto.locale || 'es',
          isDemo: false,
        },
      });

      await tx.authIdentity.create({
        data: {
          userId: user.id,
          provider: AuthProvider.EMAIL,
          providerUserId: email,
          passwordHash,
        },
      });

      return user;
    });

    return this.issueSession(createdUser);
  }

  async login(dto: LoginDto): Promise<DemoSessionResponse> {
    const email = dto.email.trim().toLowerCase();
    const identity = await this.prisma.authIdentity.findUnique({
      where: {
        provider_providerUserId: {
          provider: AuthProvider.EMAIL,
          providerUserId: email,
        },
      },
      include: { user: true },
    });

    if (
      !identity ||
      !identity.passwordHash ||
      !this.verifyPassword(dto.password, identity.passwordHash)
    ) {
      throw new UnauthorizedException('Correo o contraseña incorrectos');
    }

    return this.issueSession(identity.user);
  }

  private async verifyGoogleToken(
    dto: SocialLoginDto,
  ): Promise<VerifiedSocialIdentity> {
    const expectedClientId = this.configService
      .get<string>('GOOGLE_CLIENT_ID')
      ?.trim();

    if (dto.idToken) {
      const res = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(dto.idToken)}`,
      );
      if (!res.ok) {
        throw new UnauthorizedException('Token de Google inválido o expirado');
      }
      const data = (await res.json()) as {
        sub?: string;
        email?: string;
        name?: string;
        picture?: string;
        aud?: string;
      };
      if (!data.sub) {
        throw new UnauthorizedException('Token de Google sin identificador sub');
      }
      if (expectedClientId && data.aud !== expectedClientId) {
        throw new UnauthorizedException(
          'Token de Google no corresponde a la aplicación',
        );
      }
      return {
        providerUserId: data.sub,
        email: data.email?.toLowerCase(),
        displayName: data.name,
        avatarUrl: data.picture,
      };
    }

    if (dto.accessToken) {
      const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${dto.accessToken}` },
      });
      if (!res.ok) {
        throw new UnauthorizedException(
          'Access token de Google inválido o expirado',
        );
      }
      const data = (await res.json()) as {
        sub?: string;
        email?: string;
        name?: string;
        picture?: string;
      };
      if (!data.sub) {
        throw new UnauthorizedException('Perfil de Google inválido');
      }
      return {
        providerUserId: data.sub,
        email: data.email?.toLowerCase(),
        displayName: data.name,
        avatarUrl: data.picture,
      };
    }

    return this.fallbackSandboxIdentity(dto);
  }

  private async verifyFacebookToken(
    dto: SocialLoginDto,
  ): Promise<VerifiedSocialIdentity> {
    if (dto.accessToken) {
      const res = await fetch(
        `https://graph.facebook.com/me?fields=id,name,email,picture.type(large)&access_token=${encodeURIComponent(dto.accessToken)}`,
      );
      if (!res.ok) {
        throw new UnauthorizedException(
          'Token de Facebook inválido o expirado',
        );
      }
      const data = (await res.json()) as {
        id?: string;
        name?: string;
        email?: string;
        picture?: { data?: { url?: string } };
      };
      if (!data.id) {
        throw new UnauthorizedException('Perfil de Facebook inválido');
      }
      return {
        providerUserId: data.id,
        email: data.email?.toLowerCase(),
        displayName: data.name,
        avatarUrl: data.picture?.data?.url,
      };
    }

    return this.fallbackSandboxIdentity(dto);
  }

  private verifyAppleToken(dto: SocialLoginDto): VerifiedSocialIdentity {
    if (dto.idToken) {
      const parts = dto.idToken.split('.');
      if (parts.length !== 3) {
        throw new UnauthorizedException('Token de Apple con formato inválido');
      }
      try {
        const payload = JSON.parse(
          Buffer.from(parts[1], 'base64url').toString('utf8'),
        ) as {
          sub?: string;
          email?: string;
          iss?: string;
          aud?: string;
          exp?: number;
        };
        const expectedClientId = this.configService
          .get<string>('APPLE_CLIENT_ID')
          ?.trim();
        if (!payload.sub) {
          throw new UnauthorizedException('Token de Apple sin sub');
        }
        if (payload.iss && payload.iss !== 'https://appleid.apple.com') {
          throw new UnauthorizedException('Emisor de token Apple inválido');
        }
        if (expectedClientId && payload.aud !== expectedClientId) {
          throw new UnauthorizedException(
            'Token de Apple no corresponde a la aplicación',
          );
        }
        if (payload.exp && payload.exp * 1000 < Date.now()) {
          throw new UnauthorizedException('Token de Apple expirado');
        }
        return {
          providerUserId: payload.sub,
          email: payload.email?.toLowerCase() ?? dto.email,
          displayName: dto.displayName,
          avatarUrl: dto.avatarUrl,
        };
      } catch (err) {
        if (err instanceof UnauthorizedException) throw err;
        throw new UnauthorizedException('No se pudo validar el token de Apple');
      }
    }

    return this.fallbackSandboxIdentity(dto);
  }

  private fallbackSandboxIdentity(
    dto: SocialLoginDto,
  ): VerifiedSocialIdentity {
    const strict =
      this.configService.get<string>('SOCIAL_STRICT_VERIFY')?.trim() === 'true';
    if (strict) {
      throw new UnauthorizedException(
        'Se requiere un token OAuth válido del proveedor',
      );
    }

    const fallbackId =
      dto.providerUserId?.trim() || dto.email?.trim().toLowerCase();
    if (!fallbackId) {
      throw new BadRequestException(
        'Debes proporcionar token OAuth o email/providerUserId',
      );
    }

    return {
      providerUserId: fallbackId,
      email: dto.email?.trim().toLowerCase(),
      displayName: dto.displayName?.trim(),
      avatarUrl: dto.avatarUrl?.trim(),
    };
  }

  private mapProviderEnum(
    provider: SocialProviderInput | OAuthProviderName,
  ): AuthProvider {
    switch (provider) {
      case 'GOOGLE':
        return AuthProvider.GOOGLE;
      case 'GITHUB':
        return AuthProvider.GITHUB;
      case 'FACEBOOK':
        return AuthProvider.FACEBOOK;
      case 'APPLE':
        return AuthProvider.APPLE;
    }
  }

  async handleOAuthCallback(
    profile: OAuthProfilePayload,
  ): Promise<DemoSessionResponse> {
    const email = profile.email?.trim().toLowerCase();
    if (!email) {
      throw new BadRequestException('EMAIL_REQUIRED');
    }

    const providerEnum = this.mapProviderEnum(profile.provider);
    const existingIdentity = await this.prisma.authIdentity.findUnique({
      where: {
        provider_providerUserId: {
          provider: providerEnum,
          providerUserId: profile.providerUserId,
        },
      },
      include: { user: true },
    });

    if (existingIdentity) {
      let currentUser = existingIdentity.user;
      const shouldVerifyEmail =
        !currentUser.isEmailVerified && Boolean(profile.isEmailVerified);
      const shouldFillAvatar =
        !currentUser.avatarUrl && Boolean(profile.avatarUrl);

      if (shouldVerifyEmail || shouldFillAvatar) {
        currentUser = await this.prisma.user.update({
          where: { id: currentUser.id },
          data: {
            ...(shouldVerifyEmail ? { isEmailVerified: true } : {}),
            ...(shouldFillAvatar ? { avatarUrl: profile.avatarUrl } : {}),
          },
        });
      }

      return this.issueSession(currentUser);
    }

    const displayName =
      profile.displayName?.trim() ||
      this.deriveNameFromEmail(email) ||
      'Miembro Preciar';
    const defaultCurrency =
      this.configService.get<string>('DEFAULT_CURRENCY') || 'USD';

    const user = await this.prisma.$transaction(async (tx) => {
      let targetUser = await tx.user.findUnique({ where: { email } });

      if (!targetUser) {
        targetUser = await tx.user.create({
          data: {
            displayName,
            initials: this.buildInitials(displayName),
            email,
            isEmailVerified: Boolean(profile.isEmailVerified),
            avatarUrl: profile.avatarUrl ?? null,
            city: 'Ciudad Principal',
            currencyCode: defaultCurrency,
            locale: 'es',
            isDemo: false,
          },
        });
      } else if (
        (!targetUser.isEmailVerified && profile.isEmailVerified) ||
        (!targetUser.avatarUrl && profile.avatarUrl)
      ) {
        targetUser = await tx.user.update({
          where: { id: targetUser.id },
          data: {
            ...(!targetUser.isEmailVerified && profile.isEmailVerified
              ? { isEmailVerified: true }
              : {}),
            ...(!targetUser.avatarUrl && profile.avatarUrl
              ? { avatarUrl: profile.avatarUrl }
              : {}),
          },
        });
      }

      await tx.authIdentity.create({
        data: {
          userId: targetUser.id,
          provider: providerEnum,
          providerUserId: profile.providerUserId,
        },
      });

      return targetUser;
    });

    return this.issueSession(user);
  }

  async socialLogin(dto: SocialLoginDto): Promise<DemoSessionResponse> {
    const verified =
      dto.provider === 'GOOGLE'
        ? await this.verifyGoogleToken(dto)
        : dto.provider === 'FACEBOOK'
          ? await this.verifyFacebookToken(dto)
          : this.verifyAppleToken(dto);

    const providerEnum = this.mapProviderEnum(dto.provider);

    const existingIdentity = await this.prisma.authIdentity.findUnique({
      where: {
        provider_providerUserId: {
          provider: providerEnum,
          providerUserId: verified.providerUserId,
        },
      },
      include: { user: true },
    });

    if (existingIdentity) {
      return this.issueSession(existingIdentity.user);
    }

    const email = verified.email ?? dto.email?.trim().toLowerCase();
    const displayName =
      verified.displayName ||
      dto.displayName?.trim() ||
      this.deriveNameFromEmail(email) ||
      'Miembro Preciar';
    const defaultCurrency =
      this.configService.get<string>('DEFAULT_CURRENCY') || 'USD';

    const user = await this.prisma.$transaction(async (tx) => {
      let targetUser = email
        ? await tx.user.findUnique({ where: { email } })
        : null;

      if (!targetUser) {
        targetUser = await tx.user.create({
          data: {
            displayName,
            initials: this.buildInitials(displayName),
            email: email ?? null,
            avatarUrl: verified.avatarUrl ?? dto.avatarUrl ?? null,
            city: dto.city?.trim() || 'Ciudad Principal',
            currencyCode: defaultCurrency,
            locale: dto.locale || 'es',
            isDemo: false,
          },
        });
      }

      await tx.authIdentity.create({
        data: {
          userId: targetUser.id,
          provider: providerEnum,
          providerUserId: verified.providerUserId,
        },
      });

      return targetUser;
    });

    return this.issueSession(user);
  }

  async getMe(userId: string): Promise<AuthMeResponse> {
    const [user, pricesCount, commentsCount, savedCount] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId } }),
      this.prisma.priceReport.count({ where: { authorId: userId } }),
      this.prisma.comment.count({ where: { authorId: userId } }),
      this.prisma.savedPriceReport.count({ where: { userId } }),
    ]);

    if (!user) {
      throw new NotFoundException('Authenticated user not found');
    }

    const profile = serializeUserProfile(user);
    return {
      ...profile,
      stats: {
        pricesCount,
        commentsCount,
        savedCount,
        estimatedSaved: toNumber(user.estimatedSaved),
      },
    };
  }
}
