import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../prisma/prisma.service';
import {
  JwtPayload,
  UserProfile,
  serializeUserProfile,
} from '../auth.types';

export const AUTH_COOKIE_NAME = 'preciar_token';

function extractJwtFromCookie(req: Request): string | null {
  const cookies = (req as Request & { cookies?: Record<string, string> })
    .cookies;
  const token = cookies?.[AUTH_COOKIE_NAME];
  return typeof token === 'string' && token.trim().length > 0
    ? token.trim()
    : null;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        ExtractJwt.fromAuthHeaderAsBearerToken(),
        extractJwtFromCookie,
      ]),
      ignoreExpiration: false,
      secretOrKey:
        configService.get<string>('JWT_SECRET') ||
        'preciar-dev-jwt-secret-change-in-production',
    });
  }

  async validate(payload: JwtPayload): Promise<UserProfile> {
    if (!payload?.sub) {
      throw new UnauthorizedException('Invalid authentication token');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user) {
      throw new UnauthorizedException('User session is no longer valid');
    }

    return serializeUserProfile(user);
  }
}
