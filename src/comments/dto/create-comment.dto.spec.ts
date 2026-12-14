import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { CreateCommentDto } from './create-comment.dto';

describe('CreateCommentDto', () => {
  const pipe = new ValidationPipe({ whitelist: true, transform: true });

  it('trims body and accepts optional parentId UUID', async () => {
    const result = (await pipe.transform(
      {
        body: '  Buen precio confirmado  ',
        parentId: '66666666-6666-4666-8666-666666666601',
      },
      { type: 'body', metatype: CreateCommentDto },
    )) as CreateCommentDto;

    expect(result.body).toBe('Buen precio confirmado');
    expect(result.parentId).toBe('66666666-6666-4666-8666-666666666601');
  });

  it('converts blank parentId to undefined and rejects blank body or invalid parentId', async () => {
    const valid = (await pipe.transform(
      { body: 'Comentario', parentId: '   ' },
      { type: 'body', metatype: CreateCommentDto },
    )) as CreateCommentDto;
    expect(valid.parentId).toBeUndefined();

    await expect(
      pipe.transform(
        { body: '   ' },
        { type: 'body', metatype: CreateCommentDto },
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      pipe.transform(
        { body: 'Hola', parentId: 'not-a-uuid' },
        { type: 'body', metatype: CreateCommentDto },
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
