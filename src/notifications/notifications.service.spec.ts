import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  let prismaMock: {
    deviceToken: {
      upsert: jest.Mock;
      deleteMany: jest.Mock;
      findMany: jest.Mock;
      delete: jest.Mock;
    };
    priceAlert: {
      findMany: jest.Mock;
    };
  };
  let configMock: { get: jest.Mock };
  let service: NotificationsService;

  beforeEach(() => {
    prismaMock = {
      deviceToken: {
        upsert: jest.fn(),
        deleteMany: jest.fn(),
        findMany: jest.fn(),
        delete: jest.fn(),
      },
      priceAlert: {
        findMany: jest.fn(),
      },
    };
    configMock = {
      get: jest.fn().mockReturnValue(undefined),
    };
    service = new NotificationsService(
      prismaMock as unknown as PrismaService,
      configMock as unknown as ConfigService,
    );
  });

  it('registers and unregisters a device push token', async () => {
    const tokenRow = {
      id: 'tok-1',
      token: 'fcm-token-abc',
      platform: 'android',
      locale: 'es',
      updatedAt: new Date(),
    };
    prismaMock.deviceToken.upsert.mockResolvedValue(tokenRow);
    prismaMock.deviceToken.deleteMany.mockResolvedValue({ count: 1 });

    const registered = await service.registerToken('user-1', {
      token: 'fcm-token-abc',
      platform: 'android',
      locale: 'es',
    });
    expect(registered.token).toBe('fcm-token-abc');
    expect(prismaMock.deviceToken.upsert).toHaveBeenCalled();

    const removed = await service.unregisterToken('user-1', 'fcm-token-abc');
    expect(removed).toEqual({ removed: 1 });
  });

  it('runs in dry_run mode when Firebase credentials are not configured', async () => {
    prismaMock.deviceToken.findMany.mockResolvedValue([
      { id: 'tok-1', token: 'fcm-token-abc' },
    ]);

    const res = await service.sendTestNotification('user-1');
    expect(res).toEqual({ attempted: 1, delivered: 0, mode: 'dry_run' });
  });
});
