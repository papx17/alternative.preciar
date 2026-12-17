import { ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthGuard, IAuthModuleOptions } from '@nestjs/passport';
import type { Request, Response } from 'express';
import { OAuthStateService } from '../oauth-state.service';

export const OAUTH_STATE_COOKIE_NAME = 'preciar_oauth_state';

function createBaseOAuthGuard(
  strategyName: 'google' | 'github' | 'facebook',
  clientIdEnvKey: string,
  clientSecretEnvKey: string,
) {
  @Injectable()
  class DynamicOAuthGuard extends AuthGuard(strategyName) {
    constructor(
      readonly configService: ConfigService,
      readonly oauthStateService: OAuthStateService,
    ) {
      super();
    }

    async canActivate(context: ExecutionContext): Promise<boolean> {
      const http = context.switchToHttp();
      const req = http.getRequest<Request>();
      const res = http.getResponse<Response>();

      const isCallback = Boolean(req.query?.code || req.query?.error);
      if (!isCallback) {
        const clientId = this.configService.get<string>(clientIdEnvKey)?.trim();
        const clientSecret = this.configService
          .get<string>(clientSecretEnvKey)
          ?.trim();
        if (!clientId || !clientSecret) {
          const requestedRedirect =
            typeof req.query?.redirectUri === 'string'
              ? req.query.redirectUri
              : undefined;
          const redirectUri =
            this.oauthStateService.resolveAllowedRedirectUri(requestedRedirect);
          const sep = redirectUri.includes('?') ? '&' : '?';
          res.redirect(`${redirectUri}${sep}error=provider_not_configured`);
          return false;
        }
      }

      if (isCallback && req.query?.error) {
        const cookies = (req as Request & { cookies?: Record<string, string> })
          .cookies;
        const stateParam =
          typeof req.query?.state === 'string' ? req.query.state : undefined;
        let redirectUri = this.oauthStateService.getDefaultRedirectUri();
        try {
          const verified = this.oauthStateService.verifyState(
            stateParam,
            cookies?.[OAUTH_STATE_COOKIE_NAME],
          );
          redirectUri = verified.redirectUri;
        } catch {
          // keep default redirect
        }
        res.clearCookie(OAUTH_STATE_COOKIE_NAME, { path: '/' });
        const sep = redirectUri.includes('?') ? '&' : '?';
        res.redirect(`${redirectUri}${sep}error=oauth_denied`);
        return false;
      }

      return (await super.canActivate(context)) as boolean;
    }

    getAuthenticateOptions(context: ExecutionContext): IAuthModuleOptions {
      const http = context.switchToHttp();
      const req = http.getRequest<Request>();
      const res = http.getResponse<Response>();
      const isCallback = Boolean(req.query?.code || req.query?.error);

      if (isCallback) {
        return { session: false };
      }

      const requestedRedirect =
        typeof req.query?.redirectUri === 'string'
          ? req.query.redirectUri
          : undefined;
      const { state, nonce } =
        this.oauthStateService.createState(requestedRedirect);
      const isProd =
        this.configService.get<string>('NODE_ENV') === 'production';

      res.cookie(OAUTH_STATE_COOKIE_NAME, nonce, {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProd,
        maxAge: 10 * 60 * 1000,
        path: '/',
      });

      return {
        session: false,
        state,
      };
    }
  }

  return DynamicOAuthGuard;
}

@Injectable()
export class GoogleOAuthGuard extends createBaseOAuthGuard(
  'google',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
) {}

@Injectable()
export class GithubOAuthGuard extends createBaseOAuthGuard(
  'github',
  'GITHUB_CLIENT_ID',
  'GITHUB_CLIENT_SECRET',
) {}

@Injectable()
export class FacebookOAuthGuard extends createBaseOAuthGuard(
  'facebook',
  'FACEBOOK_APP_ID',
  'FACEBOOK_APP_SECRET',
) {}
