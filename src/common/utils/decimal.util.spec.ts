import { Prisma } from '@prisma/client';
import { toNullableNumber, toNumber } from './decimal.util';

describe('decimal.util', () => {
  describe('toNumber', () => {
    it('converts Prisma.Decimal to a JSON number', () => {
      const value = new Prisma.Decimal('312.50');
      const result = toNumber(value);
      expect(typeof result).toBe('number');
      expect(result).toBe(312.5);
    });

    it('converts numeric strings and finite numbers cleanly', () => {
      expect(toNumber('6.45')).toBe(6.45);
      expect(toNumber(185.5)).toBe(185.5);
    });

    it('returns fallback for null, undefined, empty string, or NaN', () => {
      expect(toNumber(null)).toBe(0);
      expect(toNumber(undefined, 10)).toBe(10);
      expect(toNumber('')).toBe(0);
      expect(toNumber('not-a-number', -1)).toBe(-1);
    });
  });

  describe('toNullableNumber', () => {
    it('returns null for null, undefined, or empty string', () => {
      expect(toNullableNumber(null)).toBeNull();
      expect(toNullableNumber(undefined)).toBeNull();
      expect(toNullableNumber('')).toBeNull();
    });

    it('converts Prisma.Decimal and numeric string to number', () => {
      const dec = new Prisma.Decimal('8.90');
      expect(toNullableNumber(dec)).toBe(8.9);
      expect(typeof toNullableNumber(dec)).toBe('number');
      expect(toNullableNumber('25.00')).toBe(25);
    });
  });
});
