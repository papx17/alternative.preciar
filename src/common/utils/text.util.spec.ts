import {
  isUuid,
  normalizeText,
  slugify,
  toOptionalNumber,
  toRequiredNumber,
  trimString,
  trimToUndefined,
  trimUpperToUndefined,
} from './text.util';

describe('text.util', () => {
  describe('normalizeText', () => {
    it('matches all canonical seeded product normalized names', () => {
      expect(normalizeText('Aceite de oliva virgen extra Carbonell 1L')).toBe(
        'aceite de oliva virgen extra carbonell 1l',
      );
      expect(normalizeText('Auriculares inalámbricos Sony WH-1000XM5')).toBe(
        'auriculares inalambricos sony wh-1000xm5',
      );
      expect(normalizeText('Menú Ejecutivo Casero (2 platos + bebida)')).toBe(
        'menu ejecutivo casero 2 platos bebida',
      );
      expect(normalizeText('Cambio de aceite y revisión 15 puntos')).toBe(
        'cambio de aceite y revision 15 puntos',
      );
      expect(normalizeText('Detergente líquido Ariel Original 45 lavados')).toBe(
        'detergente liquido ariel original 45 lavados',
      );
      expect(normalizeText('Filtro de aceite Bosch P3314')).toBe(
        'filtro de aceite bosch p3314',
      );
    });

    it('strips diacritics, punctuation, and collapses extra whitespace', () => {
      expect(normalizeText('  Café  Nescafé   Clásico!!  200g  ')).toBe(
        'cafe nescafe clasico 200g',
      );
    });
  });

  describe('slugify', () => {
    it('creates URL-safe hyphenated slugs', () => {
      expect(slugify('Mercado San Antón Express')).toBe(
        'mercado-san-anton-express',
      );
      expect(slugify('AutoRepuestos El Taller!')).toBe(
        'autorepuestos-el-taller',
      );
    });

    it('falls back when input has no alphanumeric characters', () => {
      expect(slugify('!!!', 'negocio')).toBe('negocio');
      expect(slugify('   ')).toBe('negocio');
    });
  });

  describe('trim helpers and isUuid', () => {
    it('trims strings and converts blank strings to undefined', () => {
      expect(trimString('  hola  ')).toBe('hola');
      expect(trimToUndefined('   ')).toBeUndefined();
      expect(trimToUndefined('  abc  ')).toBe('abc');
      expect(trimUpperToUndefined(' usd ')).toBe('USD');
      expect(trimUpperToUndefined('   ')).toBeUndefined();
    });

    it('validates UUID v4/standard formats', () => {
      expect(isUuid('11111111-1111-4111-8111-111111111101')).toBe(true);
      expect(isUuid('viveres')).toBe(false);
    });
  });

  describe('numeric transform helpers', () => {
    it('parses trimmed numeric strings and numbers while rejecting booleans and normalizing empty strings', () => {
      expect(toOptionalNumber(undefined)).toBeUndefined();
      expect(toOptionalNumber(null)).toBeUndefined();
      expect(toOptionalNumber('')).toBeUndefined();
      expect(toOptionalNumber('   ')).toBeUndefined();
      expect(toOptionalNumber('10.10')).toBe(10.1);
      expect(toOptionalNumber(6.45)).toBe(6.45);
      expect(toOptionalNumber(true)).toBe(true);
      expect(toOptionalNumber(false)).toBe(false);
      expect(Number.isNaN(toOptionalNumber('abc'))).toBe(true);
      expect(toOptionalNumber(['1'])).toEqual(['1']);

      expect(toRequiredNumber('')).toBeUndefined();
      expect(toRequiredNumber('  ')).toBeUndefined();
      expect(toRequiredNumber(' 5 ')).toBe(5);
      expect(toRequiredNumber(5)).toBe(5);
      expect(toRequiredNumber(true)).toBe(true);
      expect(toRequiredNumber(false)).toBe(false);
      expect(toRequiredNumber(null)).toBeNull();
    });
  });
});
