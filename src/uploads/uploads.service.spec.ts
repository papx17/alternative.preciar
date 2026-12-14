import { BadRequestException, PayloadTooLargeException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import { MAX_IMAGE_SIZE_BYTES, UploadsService } from './uploads.service';

const mockUpload = jest.fn();
const mockGetPublicUrl = jest.fn();
const mockFrom = jest.fn(() => ({
  upload: mockUpload,
  getPublicUrl: mockGetPublicUrl,
}));

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => ({
    storage: {
      from: mockFrom,
    },
  })),
}));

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

describe('UploadsService', () => {
  let tempUploadDir: string;
  const originalUploadDir = process.env.UPLOAD_DIR;

  beforeEach(() => {
    tempUploadDir = fs.mkdtempSync(
      path.join(process.cwd(), '.tmp-uploads-spec-'),
    );
    process.env.UPLOAD_DIR = tempUploadDir;
    jest.clearAllMocks();
  });

  afterEach(() => {
    if (originalUploadDir === undefined) {
      delete process.env.UPLOAD_DIR;
    } else {
      process.env.UPLOAD_DIR = originalUploadDir;
    }
    fs.rmSync(tempUploadDir, { recursive: true, force: true });
  });

  it('writes valid PNG, JPEG, and WebP buffers to local disk fallback when Supabase is unset', async () => {
    const config = { get: jest.fn().mockReturnValue('') } as unknown as ConfigService;
    const service = new UploadsService(config);

    const pngRes = await service.uploadImage(makeFile(PNG_BUFFER, 'image/png'));
    const jpgRes = await service.uploadImage(makeFile(JPEG_BUFFER, 'image/jpeg'));
    const webpRes = await service.uploadImage(makeFile(WEBP_BUFFER, 'image/webp'));

    expect(pngRes.url).toMatch(/^\/uploads\/.+\.png$/);
    expect(jpgRes.url).toMatch(/^\/uploads\/.+\.jpg$/);
    expect(webpRes.url).toMatch(/^\/uploads\/.+\.webp$/);

    const pngFile = path.join(tempUploadDir, path.basename(pngRes.url));
    expect(fs.existsSync(pngFile)).toBe(true);
    expect(fs.readFileSync(pngFile)).toEqual(PNG_BUFFER);
  });

  it('rejects missing files, spoofed magic bytes, unsupported MIMEs, and >5 MB files', async () => {
    const config = { get: jest.fn().mockReturnValue('') } as unknown as ConfigService;
    const service = new UploadsService(config);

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
  });

  it('uploads to Supabase Storage when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set', async () => {
    mockUpload.mockResolvedValue({ error: null });
    mockGetPublicUrl.mockReturnValue({
      data: {
        publicUrl:
          'https://demo.supabase.co/storage/v1/object/public/preciar-media/price-reports/test.png',
      },
    });

    const config = {
      get: jest.fn((key: string) => {
        if (key === 'SUPABASE_URL') return 'https://demo.supabase.co';
        if (key === 'SUPABASE_SERVICE_ROLE_KEY') return 'service-role-secret';
        if (key === 'SUPABASE_STORAGE_BUCKET') return 'preciar-media';
        return undefined;
      }),
    } as unknown as ConfigService;

    const service = new UploadsService(config);
    const result = await service.uploadImage(makeFile(PNG_BUFFER, 'image/png'));

    expect(mockFrom).toHaveBeenCalledWith('preciar-media');
    expect(mockUpload).toHaveBeenCalledWith(
      expect.stringMatching(/^price-reports\/.+\.png$/),
      PNG_BUFFER,
      { contentType: 'image/png', upsert: false },
    );
    expect(result.url).toContain('https://demo.supabase.co/storage/v1/');
  });
});
