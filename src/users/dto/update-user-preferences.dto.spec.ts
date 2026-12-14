import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { UpdateUserPreferencesDto } from './update-user-preferences.dto';

describe('UpdateUserPreferencesDto', () => {
  const pipe = new ValidationPipe({ whitelist: true, transform: true });
  const metadata = {
    type: 'body' as const,
    metatype: UpdateUserPreferencesDto,
  };

  it('trims city/locale, uppercases currencyCode, and strips unknown properties', async () => {
    const transformed = await pipe.transform(
      {
        city: '  Madrid  ',
        currencyCode: ' usd ',
        locale: ' ES ',
        role: 'ADMIN',
      },
      metadata,
    );

    expect(transformed).toEqual({
      city: 'Madrid',
      currencyCode: 'USD',
      locale: 'es',
    });
    expect((transformed as Record<string, unknown>).role).toBeUndefined();
  });

  it('rejects invalid currencyCode and empty city string', async () => {
    await expect(
      pipe.transform({ currencyCode: 'US1' }, metadata),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      pipe.transform({ city: '   ' }, metadata),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
