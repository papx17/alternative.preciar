import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy } from 'passport-google-oauth20';
import { OAuthProfilePayload } from '../auth.types';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(configService: ConfigService) {
    const clientID =
      configService.get<string>('GOOGLE_CLIENT_ID')?.trim() ||
      'unconfigured-google-client-id';
    const clientSecret =
      configService.get<string>('GOOGLE_CLIENT_SECRET')?.trim() ||
      'unconfigured-google-client-secret';
    const apiPublicUrl = (
      configService.get<string>('API_PUBLIC_URL')?.trim() ||
      'http://localhost:3001/api/v1'
    ).replace(/\/+$/, '');
    const callbackURL =
      configService.get<string>('GOOGLE_CALLBACK_URL')?.trim() ||
      `${apiPublicUrl}/auth/google/callback`;

    super({
      clientID,
      clientSecret,
      callbackURL,
      scope: ['profile', 'email'],
    });
  }

  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
  ): OAuthProfilePayload {
    const primaryEmail = profile.emails?.[0];
    const verified =
      typeof (primaryEmail as { verified?: boolean } | undefined)?.verified ===
      'boolean'
        ? Boolean((primaryEmail as { verified?: boolean }).verified)
        : Boolean(primaryEmail?.value);

    return {
      provider: 'GOOGLE',
      providerUserId: profile.id,
      email: primaryEmail?.value?.trim().toLowerCase(),
      isEmailVerified: verified,
      displayName: profile.displayName?.trim() || undefined,
      avatarUrl: profile.photos?.[0]?.value || undefined,
    };
  }
}
