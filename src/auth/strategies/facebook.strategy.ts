import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy } from 'passport-facebook';
import { OAuthProfilePayload } from '../auth.types';

@Injectable()
export class FacebookStrategy extends PassportStrategy(Strategy, 'facebook') {
  constructor(configService: ConfigService) {
    const clientID =
      configService.get<string>('FACEBOOK_APP_ID')?.trim() ||
      'unconfigured-facebook-app-id';
    const clientSecret =
      configService.get<string>('FACEBOOK_APP_SECRET')?.trim() ||
      'unconfigured-facebook-app-secret';
    const apiPublicUrl = (
      configService.get<string>('API_PUBLIC_URL')?.trim() ||
      'http://localhost:3001/api/v1'
    ).replace(/\/+$/, '');
    const callbackURL =
      configService.get<string>('FACEBOOK_CALLBACK_URL')?.trim() ||
      `${apiPublicUrl}/auth/facebook/callback`;

    super({
      clientID,
      clientSecret,
      callbackURL,
      scope: ['email', 'public_profile'],
      profileFields: ['id', 'emails', 'name', 'displayName', 'photos'],
    });
  }

  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
  ): OAuthProfilePayload {
    const email = profile.emails?.[0]?.value?.trim().toLowerCase();
    const fullName =
      profile.displayName?.trim() ||
      [profile.name?.givenName, profile.name?.familyName]
        .filter(Boolean)
        .join(' ')
        .trim() ||
      undefined;

    return {
      provider: 'FACEBOOK',
      providerUserId: profile.id,
      email,
      isEmailVerified: Boolean(email),
      displayName: fullName,
      avatarUrl: profile.photos?.[0]?.value || undefined,
    };
  }
}
