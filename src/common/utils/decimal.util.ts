import { Prisma } from '@prisma/client';

export type NumericLike =
  | Prisma.Decimal
  | { toNumber: () => number }
  | number
  | string
  | null
  | undefined;

export function toNumber(value: NumericLike, fallback = 0): number {
  if (value === null || value === undefined || value === '') {
    return fallback;
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }

  if (
    typeof value === 'object' &&
    typeof (value as { toNumber?: unknown }).toNumber === 'function'
  ) {
    const num = (value as { toNumber: () => number }).toNumber();
    return Number.isFinite(num) ? num : fallback;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function toNullableNumber(value: NumericLike): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  if (
    typeof value === 'object' &&
    typeof (value as { toNumber?: unknown }).toNumber === 'function'
  ) {
    const num = (value as { toNumber: () => number }).toNumber();
    return Number.isFinite(num) ? num : null;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}
