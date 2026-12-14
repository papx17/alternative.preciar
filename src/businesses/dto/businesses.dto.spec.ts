import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { CreateBusinessReviewDto } from './create-business-review.dto';
import { CreateBusinessDto } from './create-business.dto';
import { GetBusinessesQueryDto } from './get-businesses-query.dto';

describe('Businesses DTOs', () => {
  const pipe = new ValidationPipe({ whitelist: true, transform: true });

  it('validates GetBusinessesQueryDto filter and trims q/city', async () => {
    const valid = (await pipe.transform(
      { filter: 'DELIVERY', city: '  Madrid ', q: '  Mercadona ' },
      { type: 'query', metatype: GetBusinessesQueryDto },
    )) as GetBusinessesQueryDto;

    expect(valid.filter).toBe('delivery');
    expect(valid.city).toBe('Madrid');
    expect(valid.q).toBe('Mercadona');

    await expect(
      pipe.transform(
        { filter: 'unknown' },
        { type: 'query', metatype: GetBusinessesQueryDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('validates CreateBusinessDto and strips unknown fields', async () => {
    const result = (await pipe.transform(
      {
        name: '  Tienda Nueva ',
        city: ' Madrid ',
        neighborhood: '  Centro ',
        hasDelivery: true,
        extra: 'ignored',
      },
      { type: 'body', metatype: CreateBusinessDto },
    )) as CreateBusinessDto & { extra?: string };

    expect(result.name).toBe('Tienda Nueva');
    expect(result.city).toBe('Madrid');
    expect(result.neighborhood).toBe('Centro');
    expect(result.hasDelivery).toBe(true);
    expect(result.extra).toBeUndefined();
  });

  it('transforms rating to integer and enforces 1..5 bounds in CreateBusinessReviewDto', async () => {
    const valid = (await pipe.transform(
      { rating: '5', comment: '  Muy buena tienda  ', isVerifiedPurchase: true },
      { type: 'body', metatype: CreateBusinessReviewDto },
    )) as CreateBusinessReviewDto;

    expect(valid.rating).toBe(5);
    expect(valid.comment).toBe('Muy buena tienda');

    for (const invalidRating of [0, 6, 4.5, 'abc', true, false, '', '  ']) {
      await expect(
        pipe.transform(
          { rating: invalidRating, comment: 'Texto válido' },
          { type: 'body', metatype: CreateBusinessReviewDto },
        ),
      ).rejects.toThrow(BadRequestException);
    }
  });
});
