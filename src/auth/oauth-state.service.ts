import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomBytes, timingSafeEqual } from 'crypto';

interface StatePayload {
  nonce: string;
  redirectUri: string;
  exp: number;
}

const STATE_TTL_MS = 10 * 60 * 1000;

@Injectable()
export class OAuthStateService {
  constructor(private readonly configService: ConfigService) {}

  private getSigningSecret(): string {
    return (
      this.configService.get<string>('JWT_SECRET')?.trim() ||
      'preciar-dev-jwt-secret-change-in-production'
    );
  }

  getDefaultRedirectUri(): string {
    const frontendUrl =
      this.configService.get<string>('FRONTEND_URL')?.trim() ||
      'http://localhost:8081';
    return `${frontendUrl.replace(/\/+$/, '')}/auth/callback`;
  }

  resolveAllowedRedirectUri(requested?: string): string {
    const fallback = this.getDefaultRedirectUri();
    const candidate = requested?.trim();
    if (!candidate) {
      return fallback;
    }

    const mobileScheme =
      this.configService.get<string>('MOBILE_APP_SCHEME')?.trim() || 'preciar';
    if (candidate.startsWith(`${mobileScheme}://`)) {
      return candidate;
    }

    try {
      const targetUrl = new URL(candidate);
      const allowedOrigins = new Set<string>();
      const frontendUrl = this.configService.get<string>('FRONTEND_URL')?.trim();
      if (frontendUrl) {
        try {
          allowedOrigins.add(new URL(frontendUrl).origin);
        } catch {
          // ignore malformed FRONTEND_URL
        }
      }
      const corsRaw = this.configService.get<string>('CORS_ORIGINS')?.trim();
      if (corsRaw && corsRaw !== '*') {
        for (const entry of corsRaw.split(',')) {
          const trimmed = entry.trim();
          if (!trimmed) continue;
          try {
            allowedOrigins.add(new URL(trimmed).origin);
          } catch {
            // ignore malformed origin
          }
        }
      }

      if (
        allowedOrigins.has(targetUrl.origin) ||
        targetUrl.hostname === 'localhost' ||
        targetUrl.hostname === '127.0.0.1'
      ) {
        return targetUrl.toString();
      }
    } catch {
      return fallback;
    }

    return fallback;
  }

  private sign(encodedPayload: string): string {
    return createHmac('sha256', this.getSigningSecret())
      .update(encodedPayload)
      .digest('base64url');
  }

  createState(redirectUri?: string): { state: string; nonce: string } {
    const nonce = randomBytes(24).toString('hex');
    const safeRedirect = this.resolveAllowedRedirectUri(redirectUri);
    const payload: StatePayload = {
      nonce,
      redirectUri: safeRedirect,
      exp: Date.now() + STATE_TTL_MS,
    };
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString(
      'base64url',
    );
    const sig = this.sign(encoded);
    return {
      state: `${encoded}.${sig}`,
      nonce,
    };
  }

  verifyState(state: string | undefined, cookieNonce: string | undefined): {
    redirectUri: string;
  } {
    if (!state || !cookieNonce) {
      throw new UnauthorizedException('INVALID_OAUTH_STATE');
    }

    const parts = state.split('.');
    if (parts.length !== 2) {
      throw new UnauthorizedException('INVALID_OAUTH_STATE');
    }

    const [encoded, providedSig] = parts;
    const expectedSig = this.sign(encoded);
    const providedBuf = Buffer.from(providedSig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');

    if (
      providedBuf.length !== expectedBuf.length ||
      !timingSafeEqual(providedBuf, expectedBuf)
    ) {
      throw new UnauthorizedException('INVALID_OAUTH_STATE');
    }

    let parsed: StatePayload;
    try {
      parsed = JSON.parse(
        Buffer.from(encoded, 'base64url').toString('utf8'),
      ) as StatePayload;
    } catch {
      throw new UnauthorizedException('INVALID_OAUTH_STATE');
    }

    if (
      !parsed.nonce ||
      !parsed.redirectUri ||
      typeof parsed.exp !== 'number' ||
      parsed.exp < Date.now()
    ) {
      throw new UnauthorizedException('EXPIRED_OAUTH_STATE');
    }

    const nonceA = Buffer.from(parsed.nonce, 'utf8');
    const nonceB = Buffer.from(cookieNonce, 'utf8');
    if (nonceA.length !== nonceB.length || !timingSafeEqual(nonceA, nonceB)) {
      throw new UnauthorizedException('MISMATCHED_OAUTH_STATE');
    }

    return { redirectUri: this.resolveAllowedRedirectUri(parsed.redirectUri) };
  }
}
