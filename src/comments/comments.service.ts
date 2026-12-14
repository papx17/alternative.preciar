import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  AuthorSummary,
  serializeAuthorSummary,
} from '../common/utils/serializers.util';
import { MissionsService } from '../missions/missions.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCommentDto } from './dto/create-comment.dto';

export interface CommentNode {
  id: string;
  priceReportId: string;
  authorId: string;
  parentId: string | null;
  body: string;
  likesCount: number;
  isLikedByMe: boolean;
  createdAt: Date;
  author: AuthorSummary;
  replies: CommentNode[];
}

export interface ToggleCommentLikeResponse {
  isLikedByMe: boolean;
  likesCount: number;
}

@Injectable()
export class CommentsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly missionsService?: MissionsService,
  ) {}

  async getCommentTree(
    priceReportId: string,
    userId: string | null,
  ): Promise<CommentNode[]> {
    const report = await this.prisma.priceReport.findUnique({
      where: { id: priceReportId },
      select: { id: true },
    });
    if (!report) {
      throw new NotFoundException('Price report not found');
    }

    const comments = await this.prisma.comment.findMany({
      where: { priceReportId },
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        priceReportId: true,
        authorId: true,
        parentId: true,
        body: true,
        likesCount: true,
        createdAt: true,
        author: {
          select: {
            id: true,
            displayName: true,
            initials: true,
            avatarUrl: true,
            level: true,
          },
        },
      },
    });

    let likedSet = new Set<string>();
    if (userId && comments.length > 0) {
      const likes = await this.prisma.commentLike.findMany({
        where: {
          userId,
          commentId: { in: comments.map((comment) => comment.id) },
        },
        select: { commentId: true },
      });
      likedSet = new Set(likes.map((like) => like.commentId));
    }

    const nodeMap = new Map<string, CommentNode>();
    for (const comment of comments) {
      nodeMap.set(comment.id, {
        id: comment.id,
        priceReportId: comment.priceReportId,
        authorId: comment.authorId,
        parentId: comment.parentId,
        body: comment.body,
        likesCount: comment.likesCount,
        isLikedByMe: likedSet.has(comment.id),
        createdAt: comment.createdAt,
        author: serializeAuthorSummary(comment.author),
        replies: [],
      });
    }

    const roots: CommentNode[] = [];
    for (const comment of comments) {
      const node = nodeMap.get(comment.id);
      if (!node) {
        continue;
      }

      if (comment.parentId && nodeMap.has(comment.parentId)) {
        nodeMap.get(comment.parentId)?.replies.push(node);
      } else {
        roots.push(node);
      }
    }

    roots.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return roots;
  }

  async createComment(
    priceReportId: string,
    dto: CreateCommentDto,
    userId: string,
  ): Promise<CommentNode> {
    const createdComment = await this.prisma.$transaction(async (tx) => {
      const report = await tx.priceReport.findUnique({
        where: { id: priceReportId },
        select: { id: true },
      });
      if (!report) {
        throw new NotFoundException('Price report not found');
      }

      if (dto.parentId) {
        const parent = await tx.comment.findUnique({
          where: { id: dto.parentId },
          select: { id: true, priceReportId: true },
        });
        if (!parent) {
          throw new NotFoundException('Parent comment not found');
        }
        if (parent.priceReportId !== priceReportId) {
          throw new BadRequestException(
            'Parent comment does not belong to this price report',
          );
        }
      }

      const created = await tx.comment.create({
        data: {
          priceReportId,
          authorId: userId,
          parentId: dto.parentId ?? null,
          body: dto.body,
        },
        select: {
          id: true,
          priceReportId: true,
          authorId: true,
          parentId: true,
          body: true,
          likesCount: true,
          createdAt: true,
          author: {
            select: {
              id: true,
              displayName: true,
              initials: true,
              avatarUrl: true,
              level: true,
            },
          },
        },
      });

      const commentsCount = await tx.comment.count({
        where: { priceReportId },
      });
      await tx.priceReport.update({
        where: { id: priceReportId },
        data: { commentsCount },
      });

      return {
        id: created.id,
        priceReportId: created.priceReportId,
        authorId: created.authorId,
        parentId: created.parentId,
        body: created.body,
        likesCount: created.likesCount,
        isLikedByMe: false,
        createdAt: created.createdAt,
        author: serializeAuthorSummary(created.author),
        replies: [],
      };
    });

    if (dto.parentId && this.missionsService) {
      void this.missionsService.syncUserMissions(userId).catch(() => {});
    }

    return createdComment;
  }

  async toggleLike(
    commentId: string,
    userId: string,
  ): Promise<ToggleCommentLikeResponse> {
    const runTx = () =>
      this.prisma.$transaction(async (tx) => {
        const comment = await tx.comment.findUnique({
          where: { id: commentId },
          select: { id: true },
        });
        if (!comment) {
          throw new NotFoundException('Comment not found');
        }

        const existing = await tx.commentLike.findUnique({
          where: {
            commentId_userId: {
              commentId,
              userId,
            },
          },
          select: { id: true },
        });

        let isLikedByMe = false;
        if (existing) {
          await tx.commentLike.delete({ where: { id: existing.id } });
          isLikedByMe = false;
        } else {
          await tx.commentLike.create({
            data: { commentId, userId },
          });
          isLikedByMe = true;
        }

        const likesCount = await tx.commentLike.count({
          where: { commentId },
        });

        await tx.comment.update({
          where: { id: commentId },
          data: { likesCount },
        });

        return { isLikedByMe, likesCount };
      });

    try {
      return await runTx();
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return runTx();
      }
      throw error;
    }
  }
}
