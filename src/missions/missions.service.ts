import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

interface ActionCounts {
  reportsCount: number;
  distinctStoresCount: number;
  confirmationsCount: number;
  repliesCount: number;
}

@Injectable()
export class MissionsService {
  constructor(private readonly prisma: PrismaService) {}

  private async getActionCounts(userId: string): Promise<ActionCounts> {
    const [reportsCount, confirmationsCount, repliesCount, distinctStores] =
      await Promise.all([
        this.prisma.priceReport.count({ where: { authorId: userId } }),
        this.prisma.priceConfirmation.count({ where: { userId } }),
        this.prisma.comment.count({
          where: { authorId: userId, parentId: { not: null } },
        }),
        this.prisma.priceReport.findMany({
          where: { authorId: userId },
          distinct: ['businessId'],
          select: { businessId: true },
        }),
      ]);

    return {
      reportsCount,
      distinctStoresCount: distinctStores.length,
      confirmationsCount,
      repliesCount,
    };
  }

  private computeProgressForAction(
    actionType: string,
    counts: ActionCounts,
  ): number {
    switch (actionType) {
      case 'PUBLISH_PRICE':
        return counts.reportsCount;
      case 'DISTINCT_STORES':
        return counts.distinctStoresCount;
      case 'CONFIRM_PRICES':
        return counts.confirmationsCount;
      case 'REPLY_COMMENTS':
        return counts.repliesCount;
      default:
        return 0;
    }
  }

  async syncUserMissions(userId: string): Promise<void> {
    const [missions, existingUserMissions, counts] = await Promise.all([
      this.prisma.mission.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.prisma.userMission.findMany({ where: { userId } }),
      this.getActionCounts(userId),
    ]);

    const umMap = new Map(existingUserMissions.map((um) => [um.missionId, um]));
    const now = new Date();

    for (const mission of missions) {
      const existing = umMap.get(mission.id);
      const live = this.computeProgressForAction(mission.actionType, counts);
      const nextProgress = Math.min(
        mission.targetCount,
        Math.max(existing?.progress ?? 0, live),
      );
      const isCompleted = nextProgress >= mission.targetCount;

      if (!existing && nextProgress === 0) {
        continue;
      }

      if (
        !existing ||
        existing.progress !== nextProgress ||
        (isCompleted && !existing.completedAt)
      ) {
        await this.prisma.userMission.upsert({
          where: { userId_missionId: { userId, missionId: mission.id } },
          update: {
            progress: nextProgress,
            ...(isCompleted && !existing?.completedAt
              ? { completedAt: now }
              : {}),
          },
          create: {
            userId,
            missionId: mission.id,
            progress: nextProgress,
            completedAt: isCompleted ? now : null,
          },
        });
      }
    }
  }

  async listForUser(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    await this.syncUserMissions(userId);

    const [missions, userMissions] = await Promise.all([
      this.prisma.mission.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.prisma.userMission.findMany({ where: { userId } }),
    ]);

    const umMap = new Map(userMissions.map((um) => [um.missionId, um]));

    const items = missions.map((m) => {
      const um = umMap.get(m.id);
      const progress = Math.min(um?.progress ?? 0, m.targetCount);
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
    const mission = await this.prisma.mission.findUnique({
      where: { id: missionId },
    });
    if (!mission) {
      throw new NotFoundException('Mission not found');
    }

    await this.syncUserMissions(userId);

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.userMission.findUnique({
        where: { userId_missionId: { userId, missionId } },
      });
      if (existing?.claimedAt) {
        throw new BadRequestException('Mission already claimed');
      }
      const progress = existing?.progress ?? 0;
      if (progress < mission.targetCount) {
        throw new BadRequestException(
          `Mission not completed yet (${progress}/${mission.targetCount})`,
        );
      }

      const now = new Date();
      await tx.userMission.update({
        where: { userId_missionId: { userId, missionId } },
        data: {
          progress: mission.targetCount,
          completedAt: existing?.completedAt ?? now,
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
