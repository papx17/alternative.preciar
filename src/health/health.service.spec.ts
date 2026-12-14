import { ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { HealthService } from './health.service';

describe('HealthService', () => {
  it('returns status ok and db connected when SELECT 1 succeeds', async () => {
    const prismaMock = {
      $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    } as unknown as PrismaService;

    const service = new HealthService(prismaMock);
    const result = await service.check();

    expect(result.status).toBe('ok');
    expect(result.db).toBe('connected');
    expect(Number.isNaN(Date.parse(result.timestamp))).toBe(false);
  });

  it('throws ServiceUnavailableException (503) when database query fails', async () => {
    const prismaMock = {
      $queryRaw: jest.fn().mockRejectedValue(new Error('Connection refused')),
    } as unknown as PrismaService;

    const service = new HealthService(prismaMock);

    await expect(service.check()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
