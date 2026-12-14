import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { CreatePriceReportDto } from './create-price-report.dto';
import { GetPriceReportsQueryDto } from './get-price-reports-query.dto';

describe('PriceReports DTOs', () => {
  const pipe = new ValidationPipe({ whitelist: true, transform: true });
  const productId = '44444444-4444-4444-8444-444444444401';
  const businessId = '33333333-3333-4333-8333-333333333301';
  const categoryId = '11111111-1111-4111-8111-111111111102';

  it('transforms numeric page/limit in GetPriceReportsQueryDto and enforces bounds', async () => {
    const valid = (await pipe.transform(
      { q: '  Aceite ', category: ' viveres ', city: ' Madrid ', page: '2', limit: '25' },
      { type: 'query', metatype: GetPriceReportsQueryDto },
    )) as GetPriceReportsQueryDto;

    expect(valid.page).toBe(2);
    expect(valid.limit).toBe(25);
    expect(valid.q).toBe('Aceite');

    await expect(
      pipe.transform(
        { limit: '100' },
        { type: 'query', metatype: GetPriceReportsQueryDto },
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      pipe.transform(
        { page: '0' },
        { type: 'query', metatype: GetPriceReportsQueryDto },
      ),
    ).rejects.toThrow(BadRequestException);

    const emptyDefaults = (await pipe.transform(
      { page: '', limit: '   ', q: '  ', category: '', city: '' },
      { type: 'query', metatype: GetPriceReportsQueryDto },
    )) as GetPriceReportsQueryDto;

    expect(emptyDefaults.page).toBe(1);
    expect(emptyDefaults.limit).toBe(10);
    expect(emptyDefaults.q).toBeUndefined();
    expect(emptyDefaults.category).toBeUndefined();
    expect(emptyDefaults.city).toBeUndefined();

    for (const invalidQuery of [
      { page: 'abc' },
      { page: '-1' },
      { page: true },
      { limit: false },
    ]) {
      await expect(
        pipe.transform(invalidQuery, {
          type: 'query',
          metatype: GetPriceReportsQueryDto,
        }),
      ).rejects.toThrow(BadRequestException);
    }
  });

  it('transforms numeric price/previousPrice, validates nested DTOs, and accepts /uploads/ proofImageUrl', async () => {
    const valid = (await pipe.transform(
      {
        newProduct: { name: '  Nuevo Café ', categoryId },
        businessId,
        price: '6.45',
        previousPrice: '8.90',
        currencyCode: ' usd ',
        proofImageUrl: '/uploads/ticket.png',
      },
      { type: 'body', metatype: CreatePriceReportDto },
    )) as CreatePriceReportDto;

    expect(valid.price).toBe(6.45);
    expect(valid.previousPrice).toBe(8.9);
    expect(valid.currencyCode).toBe('USD');
    expect(valid.newProduct?.name).toBe('Nuevo Café');
    expect(valid.proofImageUrl).toBe('/uploads/ticket.png');

    await expect(
      pipe.transform(
        { productId, businessId, price: -5 },
        { type: 'body', metatype: CreatePriceReportDto },
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      pipe.transform(
        {
          productId,
          businessId,
          price: 5.5,
          proofImageUrl: 'javascript:alert(1)',
        },
        { type: 'body', metatype: CreatePriceReportDto },
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      pipe.transform(
        {
          newProduct: 'not-an-object',
          businessId,
          price: 5.5,
        },
        { type: 'body', metatype: CreatePriceReportDto },
      ),
    ).rejects.toThrow(BadRequestException);

    const blankOptional = (await pipe.transform(
      { productId, businessId, price: 5.5, previousPrice: '  ' },
      { type: 'body', metatype: CreatePriceReportDto },
    )) as CreatePriceReportDto;
    expect(blankOptional.previousPrice).toBeUndefined();

    for (const invalidBody of [
      { productId, businessId, price: true },
      { productId, businessId, price: false },
      { productId, businessId, price: '' },
      { productId, businessId, price: 5.5, previousPrice: true },
      { productId, businessId, price: 5.5, previousPrice: false },
    ]) {
      await expect(
        pipe.transform(invalidBody, {
          type: 'body',
          metatype: CreatePriceReportDto,
        }),
      ).rejects.toThrow(BadRequestException);
    }
  });

  it('accepts Decimal(10, 2) maximum 99999999.99 and rejects overflow 100000000.0', async () => {
    const maxValid = (await pipe.transform(
      {
        productId,
        businessId,
        price: 99999999.99,
        previousPrice: 99999999.99,
      },
      { type: 'body', metatype: CreatePriceReportDto },
    )) as CreatePriceReportDto;

    expect(maxValid.price).toBe(99999999.99);
    expect(maxValid.previousPrice).toBe(99999999.99);

    await expect(
      pipe.transform(
        { productId, businessId, price: 100000000.0 },
        { type: 'body', metatype: CreatePriceReportDto },
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      pipe.transform(
        { productId, businessId, price: 10.0, previousPrice: 100000000.0 },
        { type: 'body', metatype: CreatePriceReportDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
