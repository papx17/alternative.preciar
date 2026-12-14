import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MissionsService {
  constructor(private readonly prisma: PrismaService) {}

  async listForUser(userId: string) {
    const [user, missions, userMissions, reportsCount, confirmationsCount, repliesCount, distinctStores] =
      await Promise.all([
        this.prisma.user.findUnique({ where: { id: userId } }),
        this.prisma.mission.findMany({ orderBy: { sortOrder: 'asc' } }),
        this.prisma.userMission.findMany({ where: { userId } }),
        this.prisma.priceReport.count({ where: { authorId: userId } }),
        this.prisma.priceConfirmation.count({ where: { userId } }),
        this.prisma.comment.count({ where: { authorId: userId, parentId: { not: null } } }),
        this.prisma.priceReport.findMany({
          where: { authorId: userId },
          distinct: ['businessId'],
          select: { businessId: true },
        }),
      ]);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const umMap = new Map(userMissions.map((um) => [um.missionId, um]));
    const liveProgress = (actionType: string): number => {
      switch (actionType) {
        case 'PUBLISH_PRICE':
          return Math.min(reportsCount, 1);
        case 'DISTINCT_STORES':
          return distinctStores.length;
        case 'CONFIRM_PRICES':
          return confirmationsCount;
        case 'REPLY_COMMENTS':
          return repliesCount;
        default:
          return 0;
      }
    };

    const items = missions.map((m) => {
      const um = umMap.get(m.id);
      const rawProgress = Math.max(um?.progress ?? 0, liveProgress(m.actionType));
      const progress = Math.min(rawProgress, m.targetCount);
      const isCompleted = progress >= m.targetCount;
      const isClaimed = Boolean(um?.claimedAt);
      return {
        id: m.id,
        slug: m.slug,
        title: m.title,
        description: m.description,
        pointsReward: m.pointsReward,
        targetCount: m.targetCount,
        progress,
        actionType: m.actionType,
        actionRoute: m.actionRoute,
        isCompleted,
        isClaimed,
      };
    });

    const nextLevelPoints = user.level * 300;
    const pointsRemaining = Math.max(0, nextLevelPoints - user.points);

    return {
      user: {
        id: user.id,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        initials: user.initials,
        level: user.level,
        points: user.points,
        streakDays: user.streakDays,
        nextLevelPoints,
        pointsRemaining,
      },
      missions: items,
    };
  }

  async claim(userId: string, missionId: string) {
    const mission = await this.prisma.mission.findUnique({ where: { id: missionId } });
    if (!mission) {
      throw new NotFoundException('Mission not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.userMission.findUnique({
        where: { userId_missionId: { userId, missionId } },
      });
      if (existing?.claimedAt) {
        throw new BadRequestException('Mission already claimed');
      }

      const now = new Date();
      await tx.userMission.upsert({
        where: { userId_missionId: { userId, missionId } },
        update: {
          progress: mission.targetCount,
          completedAt: existing?.completedAt ?? now,
          claimedAt: now,
        },
        create: {
          userId,
          missionId,
          progress: mission.targetCount,
          completedAt: now,
          claimedAt: now,
        },
      });

      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user) throw new NotFoundException('User not found');

      const nextPoints = user.points + mission.pointsReward;
      const nextLevel = Math.max(user.level, Math.floor(nextPoints / 300) + 1);
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: { points: nextPoints, level: nextLevel },
      });

      return {
        claimed: true,
        missionId,
        pointsAwarded: mission.pointsReward,
        totalPoints: updatedUser.points,
        level: updatedUser.level,
      };
    });
  }
}
