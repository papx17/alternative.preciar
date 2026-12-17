import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy } from 'passport-github2';
import { OAuthProfilePayload } from '../auth.types';

interface GitHubEmailEntry {
  email: string;
  primary: boolean;
  verified: boolean;
  visibility?: string | null;
}

@Injectable()
export class GithubStrategy extends PassportStrategy(Strategy, 'github') {
  constructor(configService: ConfigService) {
    const clientID =
      configService.get<string>('GITHUB_CLIENT_ID')?.trim() ||
      'unconfigured-github-client-id';
    const clientSecret =
      configService.get<string>('GITHUB_CLIENT_SECRET')?.trim() ||
      'unconfigured-github-client-secret';
    const apiPublicUrl = (
      configService.get<string>('API_PUBLIC_URL')?.trim() ||
      'http://localhost:3001/api/v1'
    ).replace(/\/+$/, '');
    const callbackURL =
      configService.get<string>('GITHUB_CALLBACK_URL')?.trim() ||
      `${apiPublicUrl}/auth/github/callback`;

    super({
      clientID,
      clientSecret,
      callbackURL,
      scope: ['user:email'],
    });
  }

  private async fetchPrivateEmail(
    accessToken: string,
  ): Promise<{ email?: string; verified: boolean }> {
    try {
      const res = await fetch('https://api.github.com/user/emails', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'Preciar-OAuth',
        },
      });
      if (!res.ok) {
        return { verified: false };
      }
      const emails = (await res.json()) as GitHubEmailEntry[];
      if (!Array.isArray(emails) || emails.length === 0) {
        return { verified: false };
      }

      const selected =
        emails.find((e) => e.primary && e.verified) ||
        emails.find((e) => e.verified) ||
        emails.find((e) => e.primary) ||
        emails[0];

      return {
        email: selected?.email?.trim().toLowerCase(),
        verified: Boolean(selected?.verified),
      };
    } catch {
      return { verified: false };
    }
  }

  async validate(
    accessToken: string,
    _refreshToken: string,
    profile: Profile,
  ): Promise<OAuthProfilePayload> {
    let email = profile.emails?.[0]?.value?.trim().toLowerCase();
    let isEmailVerified = Boolean(email);

    if (!email && accessToken) {
      const fetched = await this.fetchPrivateEmail(accessToken);
      email = fetched.email;
      isEmailVerified = fetched.verified;
    }

    return {
      provider: 'GITHUB',
      providerUserId: profile.id,
      email,
      isEmailVerified,
      displayName:
        profile.displayName?.trim() || profile.username?.trim() || undefined,
      avatarUrl: profile.photos?.[0]?.value || undefined,
    };
  }
}
