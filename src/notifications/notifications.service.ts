import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AlertType } from '@prisma/client';
import { createSign } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  DevicePlatformInput,
  RegisterDeviceTokenDto,
} from './dto/device-token.dto';

interface FirebaseServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
}

export interface PushDispatchResult {
  attempted: number;
  delivered: number;
  mode: 'fcm' | 'dry_run';
}

export interface DeviceTokenSummary {
  id: string;
  token: string;
  platform: string;
  locale: string;
  updatedAt: Date;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  private cachedAccessToken: { token: string; expiresAtMs: number } | null =
    null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  private getFirebaseCredentials(): FirebaseServiceAccount | null {
    const rawJson = this.configService
      .get<string>('FIREBASE_SERVICE_ACCOUNT_JSON')
      ?.trim();

    if (rawJson) {
      try {
        const parsed = JSON.parse(rawJson) as Partial<FirebaseServiceAccount>;
        if (parsed.project_id && parsed.client_email && parsed.private_key) {
          return {
            project_id: parsed.project_id,
            client_email: parsed.client_email,
            private_key: parsed.private_key.replace(/\\n/g, '\n'),
          };
        }
      } catch {
        this.logger.warn('Invalid FIREBASE_SERVICE_ACCOUNT_JSON format');
      }
    }

    const projectId = this.configService
      .get<string>('FIREBASE_PROJECT_ID')
      ?.trim();
    const clientEmail = this.configService
      .get<string>('FIREBASE_CLIENT_EMAIL')
      ?.trim();
    const privateKey = this.configService
      .get<string>('FIREBASE_PRIVATE_KEY')
      ?.trim();

    if (projectId && clientEmail && privateKey) {
      return {
        project_id: projectId,
        client_email: clientEmail,
        private_key: privateKey.replace(/\\n/g, '\n'),
      };
    }

    return null;
  }

  private async getFirebaseAccessToken(
    creds: FirebaseServiceAccount,
  ): Promise<string> {
    if (
      this.cachedAccessToken &&
      this.cachedAccessToken.expiresAtMs > Date.now() + 60_000
    ) {
      return this.cachedAccessToken.token;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const header = Buffer.from(
      JSON.stringify({ alg: 'RS256', typ: 'JWT' }),
    ).toString('base64url');
    const claimSet = Buffer.from(
      JSON.stringify({
        iss: creds.client_email,
        scope: 'https://www.googleapis.com/auth/firebase.messaging',
        aud: 'https://oauth2.googleapis.com/token',
        iat: nowSec,
        exp: nowSec + 3600,
      }),
    ).toString('base64url');

    const unsigned = `${header}.${claimSet}`;
    const signer = createSign('RSA-SHA256');
    signer.update(unsigned);
    signer.end();
    const signature = signer.sign(creds.private_key, 'base64url');
    const assertion = `${unsigned}.${signature}`;

    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }).toString(),
    });

    if (!res.ok) {
      throw new Error(`FCM OAuth token exchange failed (${res.status})`);
    }

    const data = (await res.json()) as {
      access_token: string;
      expires_in?: number;
    };

    this.cachedAccessToken = {
      token: data.access_token,
      expiresAtMs: Date.now() + (data.expires_in ?? 3600) * 1000,
    };

    return data.access_token;
  }

  async registerToken(
    userId: string,
    dto: RegisterDeviceTokenDto,
  ): Promise<DeviceTokenSummary> {
    return this.prisma.deviceToken.upsert({
      where: { token: dto.token },
      create: {
        userId,
        token: dto.token,
        platform: dto.platform as DevicePlatformInput,
        locale: dto.locale || 'es',
      },
      update: {
        userId,
        platform: dto.platform as DevicePlatformInput,
        ...(dto.locale ? { locale: dto.locale } : {}),
      },
      select: {
        id: true,
        token: true,
        platform: true,
        locale: true,
        updatedAt: true,
      },
    });
  }

  async unregisterToken(userId: string, token: string): Promise<{ removed: number }> {
    const res = await this.prisma.deviceToken.deleteMany({
      where: { userId, token },
    });
    return { removed: res.count };
  }

  async listUserTokens(userId: string): Promise<DeviceTokenSummary[]> {
    return this.prisma.deviceToken.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        token: true,
        platform: true,
        locale: true,
        updatedAt: true,
      },
    });
  }

  async sendToUsers(
    userIds: string[],
    title: string,
    body: string,
    dataPayload?: Record<string, string>,
  ): Promise<PushDispatchResult> {
    if (userIds.length === 0) {
      return { attempted: 0, delivered: 0, mode: 'dry_run' };
    }

    const tokens = await this.prisma.deviceToken.findMany({
      where: { userId: { in: userIds } },
      select: { id: true, token: true },
    });

    if (tokens.length === 0) {
      return { attempted: 0, delivered: 0, mode: 'dry_run' };
    }

    const creds = this.getFirebaseCredentials();
    if (!creds) {
      this.logger.debug(
        `FCM dry_run (${tokens.length} tokens): ${title} - ${body}`,
      );
      return { attempted: tokens.length, delivered: 0, mode: 'dry_run' };
    }

    let delivered = 0;
    try {
      const accessToken = await this.getFirebaseAccessToken(creds);
      const endpoint = `https://fcm.googleapis.com/v1/projects/${creds.project_id}/messages:send`;

      for (const entry of tokens) {
        try {
          const res = await fetch(endpoint, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              message: {
                token: entry.token,
                notification: { title, body },
                data: dataPayload ?? {},
              },
            }),
          });

          if (res.ok) {
            delivered += 1;
          } else if (res.status === 404 || res.status === 410) {
            await this.prisma.deviceToken
              .delete({ where: { id: entry.id } })
              .catch(() => {});
          }
        } catch {
          // Continue dispatching remaining device tokens
        }
      }
    } catch (err) {
      this.logger.warn(
        `FCM dispatch skipped: ${err instanceof Error ? err.message : 'unknown error'}`,
      );
    }

    return { attempted: tokens.length, delivered, mode: 'fcm' };
  }

  async sendTestNotification(userId: string): Promise<PushDispatchResult> {
    return this.sendToUsers(
      [userId],
      'Preciar Push Activo',
      'Las notificaciones de bajadas de precio están configuradas.',
      { type: 'test' },
    );
  }

  async notifyPriceAlertMatches(params: {
    productId: string;
    productName: string;
    businessId: string;
    businessName: string;
    price: number;
    currencyCode: string;
    authorId: string;
  }): Promise<void> {
    const matchingAlerts = await this.prisma.priceAlert.findMany({
      where: {
        isActive: true,
        alertType: AlertType.PRICE_DROP,
        userId: { not: params.authorId },
        OR: [
          { productId: params.productId },
          { businessId: params.businessId },
        ],
      },
      select: { userId: true, targetPrice: true },
    });

    const userIds = Array.from(
      new Set(
        matchingAlerts
          .filter(
            (a) =>
              a.targetPrice === null ||
              Number(a.targetPrice) >= params.price,
          )
          .map((a) => a.userId),
      ),
    );

    if (userIds.length === 0) {
      return;
    }

    await this.sendToUsers(
      userIds,
      `Bajada de precio: ${params.productName}`,
      `${params.businessName} ahora a ${params.currencyCode} ${params.price.toFixed(2)}`,
      {
        type: 'price_alert',
        productId: params.productId,
        businessId: params.businessId,
      },
    );
  }
}
