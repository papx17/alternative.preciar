import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { CreateProductDto } from './create-product.dto';
import { SearchProductsQueryDto } from './search-products-query.dto';

describe('Products DTOs', () => {
  const pipe = new ValidationPipe({ whitelist: true, transform: true });
  const categoryId = '11111111-1111-4111-8111-111111111102';

  it('trims query fields in SearchProductsQueryDto', async () => {
    const query = (await pipe.transform(
      { q: '  Aceite ', category: ' viveres ', barcode: '   ' },
      { type: 'query', metatype: SearchProductsQueryDto },
    )) as SearchProductsQueryDto;

    expect(query.q).toBe('Aceite');
    expect(query.category).toBe('viveres');
    expect(query.barcode).toBeUndefined();
  });

  it('accepts /uploads/ and https:// imageUrl in CreateProductDto', async () => {
    const localImg = (await pipe.transform(
      {
        name: '  Aceite Carbonell  ',
        categoryId,
        barcode: '   ',
        imageUrl: '/uploads/sample.png',
      },
      { type: 'body', metatype: CreateProductDto },
    )) as CreateProductDto;

    expect(localImg.name).toBe('Aceite Carbonell');
    expect(localImg.barcode).toBeUndefined();
    expect(localImg.imageUrl).toBe('/uploads/sample.png');

    const remoteImg = (await pipe.transform(
      {
        name: 'Aceite Carbonell',
        categoryId,
        imageUrl: 'https://cdn.preciar.app/img.webp',
      },
      { type: 'body', metatype: CreateProductDto },
    )) as CreateProductDto;
    expect(remoteImg.imageUrl).toBe('https://cdn.preciar.app/img.webp');
  });

  it('rejects empty name, invalid categoryId UUID, and malformed imageUrl', async () => {
    await expect(
      pipe.transform(
        { name: '   ', categoryId },
        { type: 'body', metatype: CreateProductDto },
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      pipe.transform(
        { name: 'Aceite', categoryId: 'not-a-uuid' },
        { type: 'body', metatype: CreateProductDto },
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      pipe.transform(
        { name: 'Aceite', categoryId, imageUrl: 'ftp://bad/img.png' },
        { type: 'body', metatype: CreateProductDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
