import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { AuthProvider } from '@prisma/client';
import { toNumber } from '../common/utils/decimal.util';
import { PrismaService } from '../prisma/prisma.service';
import {
  DemoUserSummary,
  JwtPayload,
  UserProfile,
  serializeUserProfile,
} from './auth.types';
import { DemoSessionDto } from './dto/demo-session.dto';

export interface DemoSessionResponse {
  accessToken: string;
  user: UserProfile;
}

export interface AuthMeResponse extends UserProfile {
  stats: {
    pricesCount: number;
    commentsCount: number;
    savedCount: number;
    estimatedSaved: number;
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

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
