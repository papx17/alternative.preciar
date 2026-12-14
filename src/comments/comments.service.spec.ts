import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CommentsService } from './comments.service';

describe('CommentsService', () => {
  const author = {
    id: '22222222-2222-4222-8222-222222222201',
    displayName: 'Laura M.',
    initials: 'LM',
    avatarUrl: null,
    level: 4,
  };

  function createService(txMock: Record<string, unknown>, topMock: Record<string, unknown> = {}) {
    const prisma = {
      priceReport: {
        findUnique: jest.fn().mockResolvedValue({ id: 'report-1' }),
      },
      comment: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      commentLike: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      ...topMock,
      $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
        fn(txMock),
      ),
    } as unknown as PrismaService;

    return new CommentsService(prisma);
  }

  it('builds a nested comment tree with newest-first roots, chronological replies, and isLikedByMe', async () => {
    const service = createService(
      {},
      {
        comment: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'c-root-old',
              priceReportId: 'report-1',
              authorId: author.id,
              parentId: null,
              body: 'Primer comentario',
              likesCount: 2,
              createdAt: new Date('2026-01-01T10:00:00Z'),
              author,
            },
            {
              id: 'c-reply-1',
              priceReportId: 'report-1',
              authorId: author.id,
              parentId: 'c-root-old',
              body: 'Primera respuesta',
              likesCount: 1,
              createdAt: new Date('2026-01-01T11:00:00Z'),
              author,
            },
            {
              id: 'c-reply-2',
              priceReportId: 'report-1',
              authorId: author.id,
              parentId: 'c-root-old',
              body: 'Segunda respuesta',
              likesCount: 0,
              createdAt: new Date('2026-01-01T12:00:00Z'),
              author,
            },
            {
              id: 'c-root-new',
              priceReportId: 'report-1',
              authorId: author.id,
              parentId: null,
              body: 'Comentario más reciente',
              likesCount: 0,
              createdAt: new Date('2026-01-02T10:00:00Z'),
              author,
            },
          ]),
        },
        commentLike: {
          findMany: jest.fn().mockResolvedValue([{ commentId: 'c-reply-1' }]),
        },
      },
    );

    const tree = await service.getCommentTree('report-1', author.id);
    expect(tree).toHaveLength(2);
    expect(tree[0].id).toBe('c-root-new');
    expect(tree[1].id).toBe('c-root-old');
    expect(tree[1].replies.map((r) => r.id)).toEqual(['c-reply-1', 'c-reply-2']);
    expect(tree[1].isLikedByMe).toBe(false);
    expect(tree[1].replies[0].isLikedByMe).toBe(true);
  });

  it('throws 404 when getting comments for a missing price report', async () => {
    const service = createService(
      {},
      { priceReport: { findUnique: jest.fn().mockResolvedValue(null) } },
    );

    await expect(service.getCommentTree('missing', null)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('creates a comment and atomically updates PriceReport.commentsCount', async () => {
    const updateReport = jest.fn().mockResolvedValue({});
    const tx = {
      priceReport: {
        findUnique: jest.fn().mockResolvedValue({ id: 'report-1' }),
        update: updateReport,
      },
      comment: {
        findUnique: jest.fn(),
        create: jest.fn().mockResolvedValue({
          id: 'c-new',
          priceReportId: 'report-1',
          authorId: author.id,
          parentId: null,
          body: 'Sigue vigente',
          likesCount: 0,
          createdAt: new Date('2026-01-03T10:00:00Z'),
          author,
        }),
        count: jest.fn().mockResolvedValue(4),
      },
    };

    const service = createService(tx);
    const created = await service.createComment(
      'report-1',
      { body: 'Sigue vigente' },
      author.id,
    );

    expect(created.id).toBe('c-new');
    expect(created.replies).toEqual([]);
    expect(created.isLikedByMe).toBe(false);
    expect(updateReport).toHaveBeenCalledWith({
      where: { id: 'report-1' },
      data: { commentsCount: 4 },
    });
  });

  it('rejects cross-report parentId with 400 and missing parentId with 404', async () => {
    const txMissing = {
      priceReport: { findUnique: jest.fn().mockResolvedValue({ id: 'report-1' }) },
      comment: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const serviceMissing = createService(txMissing);
    await expect(
      serviceMissing.createComment(
        'report-1',
        { body: 'Reply', parentId: 'missing-parent' },
        author.id,
      ),
    ).rejects.toThrow(NotFoundException);

    const txCross = {
      priceReport: { findUnique: jest.fn().mockResolvedValue({ id: 'report-1' }) },
      comment: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'parent-1', priceReportId: 'other-report' }),
      },
    };
    const serviceCross = createService(txCross);
    await expect(
      serviceCross.createComment(
        'report-1',
        { body: 'Reply', parentId: 'parent-1' },
        author.id,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('toggles comment likes atomically and updates likesCount', async () => {
    const updateComment = jest.fn().mockResolvedValue({});
    const createLike = jest.fn().mockResolvedValue({ id: 'like-1' });
    const deleteLike = jest.fn().mockResolvedValue({});

    const txAdd = {
      comment: {
        findUnique: jest.fn().mockResolvedValue({ id: 'c-1' }),
        update: updateComment,
      },
      commentLike: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: createLike,
        delete: deleteLike,
        count: jest.fn().mockResolvedValue(3),
      },
    };

    const addRes = await createService(txAdd).toggleLike('c-1', author.id);
    expect(addRes).toEqual({ isLikedByMe: true, likesCount: 3 });
    expect(createLike).toHaveBeenCalled();
    expect(updateComment).toHaveBeenCalledWith({
      where: { id: 'c-1' },
      data: { likesCount: 3 },
    });

    const txRemove = {
      comment: {
        findUnique: jest.fn().mockResolvedValue({ id: 'c-1' }),
        update: updateComment,
      },
      commentLike: {
        findUnique: jest.fn().mockResolvedValue({ id: 'like-1' }),
        create: createLike,
        delete: deleteLike,
        count: jest.fn().mockResolvedValue(2),
      },
    };

    const removeRes = await createService(txRemove).toggleLike('c-1', author.id);
    expect(removeRes).toEqual({ isLikedByMe: false, likesCount: 2 });
    expect(deleteLike).toHaveBeenCalledWith({ where: { id: 'like-1' } });

    const p2002 = new Prisma.PrismaClientKnownRequestError('Unique', {
      code: 'P2002',
      clientVersion: '6.19.3',
    });
    const retryTx = jest
      .fn()
      .mockRejectedValueOnce(p2002)
      .mockResolvedValueOnce({ isLikedByMe: false, likesCount: 0 });
    const retryService = new CommentsService({
      $transaction: retryTx,
    } as unknown as PrismaService);
    await expect(retryService.toggleLike('c-1', author.id)).resolves.toEqual({
      isLikedByMe: false,
      likesCount: 0,
    });
    expect(retryTx).toHaveBeenCalledTimes(2);
  });
});
