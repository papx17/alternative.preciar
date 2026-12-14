import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MissionsService } from './missions.service';

describe('MissionsService', () => {
  let prismaMock: {
    user: { findUnique: jest.Mock; update: jest.Mock };
    mission: { findMany: jest.Mock; findUnique: jest.Mock };
    userMission: { findMany: jest.Mock; findUnique: jest.Mock; upsert: jest.Mock; update: jest.Mock };
    priceReport: { count: jest.Mock; findMany: jest.Mock };
    priceConfirmation: { count: jest.Mock };
    comment: { count: jest.Mock };
    $transaction: jest.Mock;
  };
  let service: MissionsService;

  const sampleMission = {
    id: 'mission-confirm-3',
    slug: 'confirm-3-prices',
    title: 'Confirma 3 precios',
    description: 'Ayuda a verificar 3 precios',
    pointsReward: 60,
    targetCount: 3,
    actionType: 'CONFIRM_PRICES',
    actionRoute: '/(tabs)',
    sortOrder: 3,
  };

  beforeEach(() => {
    prismaMock = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          displayName: 'Ana',
          avatarUrl: null,
          initials: 'AN',
          level: 1,
          points: 100,
          streakDays: 2,
        }),
        update: jest.fn().mockResolvedValue({ id: 'user-1', points: 160, level: 1 }),
      },
      mission: {
        findMany: jest.fn().mockResolvedValue([sampleMission]),
        findUnique: jest.fn().mockResolvedValue(sampleMission),
      },
      userMission: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue({}),
        update: jest.fn().mockResolvedValue({}),
      },
      priceReport: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
      priceConfirmation: { count: jest.fn().mockResolvedValue(1) },
      comment: { count: jest.fn().mockResolvedValue(0) },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(prismaMock)),
    };
    service = new MissionsService(prismaMock as unknown as PrismaService);
  });

  it('syncs and persists UserMission progress from live user actions', async () => {
    prismaMock.priceConfirmation.count.mockResolvedValue(2);
    prismaMock.userMission.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([
      { missionId: sampleMission.id, progress: 2, completedAt: null, claimedAt: null },
    ]);

    const overview = await service.listForUser('user-1');

    expect(prismaMock.userMission.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          userId: 'user-1',
          missionId: sampleMission.id,
          progress: 2,
          completedAt: null,
        }),
      }),
    );
    expect(overview.missions[0].progress).toBe(2);
    expect(overview.missions[0].isCompleted).toBe(false);
  });

  it('rejects claiming a mission whose progress has not reached targetCount', async () => {
    prismaMock.userMission.findUnique.mockResolvedValue({
      missionId: sampleMission.id,
      progress: 1,
      completedAt: null,
      claimedAt: null,
    });

    await expect(service.claim('user-1', sampleMission.id)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('claims a completed mission and awards points', async () => {
    prismaMock.priceConfirmation.count.mockResolvedValue(3);
    prismaMock.userMission.findUnique.mockResolvedValue({
      missionId: sampleMission.id,
      progress: 3,
      completedAt: new Date(),
      claimedAt: null,
    });

    const res = await service.claim('user-1', sampleMission.id);
    expect(res).toEqual({
      claimed: true,
      missionId: sampleMission.id,
      pointsAwarded: 60,
      totalPoints: 160,
      level: 1,
    });
  });
});
