import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MAX_IMAGE_SIZE_BYTES, UploadsService } from './uploads.service';

const PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00,
]);
const JPEG_BUFFER = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const WEBP_BUFFER = Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 ', 'binary');

function makeFile(
  buffer: Buffer,
  mimetype: string,
  size = buffer.length,
): Express.Multer.File {
  return {
    fieldname: 'file',
    originalname: 'receipt.png',
    encoding: '7bit',
    mimetype,
    size,
    buffer,
    destination: '',
    filename: '',
    path: '',
    stream: undefined as unknown as Express.Multer.File['stream'],
  };
}

function createPrismaMediaMock() {
  const store = new Map<
    string,
    { id: string; filename: string; mimeType: string; sizeBytes: number; data: Uint8Array }
  >();

  return {
    store,
    mediaAsset: {
      create: jest.fn(
        async ({
          data,
        }: {
          data: {
            id: string;
            filename: string;
            mimeType: string;
            sizeBytes: number;
            data: Uint8Array;
          };
        }) => {
          store.set(data.id, data);
          return data;
        },
      ),
      findUnique: jest.fn(async ({ where }: { where: { id: string } }) => {
        return store.get(where.id) ?? null;
      }),
    },
  };
}

describe('UploadsService', () => {
  it('stores valid PNG, JPEG, and WebP buffers in PostgreSQL MediaAsset and retrieves them by key', async () => {
    const prismaMock = createPrismaMediaMock();
    const service = new UploadsService(prismaMock as unknown as PrismaService);

    const pngRes = await service.uploadImage(makeFile(PNG_BUFFER, 'image/png'));
    const jpgRes = await service.uploadImage(makeFile(JPEG_BUFFER, 'image/jpeg'));
    const webpRes = await service.uploadImage(makeFile(WEBP_BUFFER, 'image/webp'));

    expect(pngRes.url).toMatch(/^\/uploads\/.+\.png$/);
    expect(jpgRes.url).toMatch(/^\/uploads\/.+\.jpg$/);
    expect(webpRes.url).toMatch(/^\/uploads\/.+\.webp$/);

    const fetched = await service.findMediaByKey(
      pngRes.url.replace('/uploads/', ''),
    );
    expect(fetched).not.toBeNull();
    expect(fetched?.mimeType).toBe('image/png');
    expect(Buffer.compare(fetched!.data, PNG_BUFFER)).toBe(0);
  });

  it('decodes base64 / data-URI blobs and persists them in PostgreSQL MediaAsset', async () => {
    const prismaMock = createPrismaMediaMock();
    const service = new UploadsService(prismaMock as unknown as PrismaService);

    const dataUri = `data:image/png;base64,${PNG_BUFFER.toString('base64')}`;
    const res = await service.uploadBlob({
      data: dataUri,
      filename: 'ticket-camara.png',
    });

    expect(res.url).toMatch(/^\/uploads\/.+\.png$/);
    expect(res.mimeType).toBe('image/png');
    expect(res.sizeBytes).toBe(PNG_BUFFER.length);

    const fetched = await service.findMediaByKey(res.id);
    expect(fetched).not.toBeNull();
    expect(Buffer.compare(fetched!.data, PNG_BUFFER)).toBe(0);
  });

  it('rejects missing files, spoofed magic bytes, unsupported MIMEs, invalid base64, and >5 MB files', async () => {
    const prismaMock = createPrismaMediaMock();
    const service = new UploadsService(prismaMock as unknown as PrismaService);

    await expect(service.uploadImage(undefined)).rejects.toBeInstanceOf(
      BadRequestException,
    );

    await expect(
      service.uploadImage(makeFile(Buffer.from('not-an-image'), 'image/jpeg')),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.uploadImage(makeFile(PNG_BUFFER, 'image/gif')),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.uploadImage(
        makeFile(PNG_BUFFER, 'image/png', MAX_IMAGE_SIZE_BYTES + 1),
      ),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);

    await expect(
      service.uploadBlob({ data: 'not valid base64 !!!' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.uploadBlob({
        data: Buffer.from('not-an-image').toString('base64'),
        mimeType: 'image/jpeg',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
