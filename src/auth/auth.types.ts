import { User, UserRole } from '@prisma/client';
import { toNumber } from '../common/utils/decimal.util';

export interface JwtPayload {
  sub: string;
  isDemo: boolean;
  role: UserRole;
}

export interface DemoUserSummary {
  id: string;
  displayName: string;
  initials: string;
  avatarUrl: string | null;
  city: string;
  neighborhood: string | null;
  level: number;
  points: number;
  currencyCode: string;
  locale: string;
  isDemo: boolean;
}

export interface UserProfile {
  id: string;
  displayName: string;
  initials: string;
  email: string | null;
  isEmailVerified: boolean;
  avatarUrl: string | null;
  city: string;
  neighborhood: string | null;
  role: UserRole;
  level: number;
  points: number;
  estimatedSaved: number;
  locale: string;
  currencyCode: string;
  isDemo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type OAuthProviderName = 'GOOGLE' | 'GITHUB' | 'FACEBOOK';

export interface OAuthProfilePayload {
  provider: OAuthProviderName;
  providerUserId: string;
  email?: string;
  isEmailVerified?: boolean;
  displayName?: string;
  avatarUrl?: string;
}

export function serializeUserProfile(user: User): UserProfile {
  return {
    id: user.id,
    displayName: user.displayName,
    initials: user.initials,
    email: user.email,
    isEmailVerified: user.isEmailVerified,
    avatarUrl: user.avatarUrl,
    city: user.city,
    neighborhood: user.neighborhood,
    role: user.role,
    level: user.level,
    points: user.points,
    estimatedSaved: toNumber(user.estimatedSaved),
    locale: user.locale,
    currencyCode: user.currencyCode,
    isDemo: user.isDemo,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
