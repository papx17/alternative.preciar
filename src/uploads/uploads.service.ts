import {
  BadRequestException,
  Injectable,
  PayloadTooLargeException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as path from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { UploadBlobDto } from './dto/upload-blob.dto';

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface UploadedImageResult {
  id: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
}

export interface StoredMediaAsset {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  data: Buffer;
}

interface DetectedImageFormat {
  ext: 'jpg' | 'png' | 'webp';
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
}

@Injectable()
export class UploadsService {
  constructor(private readonly prisma: PrismaService) {}

  private normalizeMimeType(rawMime?: string): string | undefined {
    const clean = rawMime?.trim().toLowerCase();
    if (!clean || clean === 'application/octet-stream') {
      return undefined;
    }
    if (clean === 'image/jpg' || clean === 'image/pjpeg') {
      return 'image/jpeg';
    }
    if (clean === 'image/x-png') {
      return 'image/png';
    }
    return clean;
  }

  private detectImageFormat(buf: Buffer): DetectedImageFormat | null {
    if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
      return { ext: 'jpg', mimeType: 'image/jpeg' };
    }
    if (buf.length >= 8 && buf.subarray(0, 8).equals(PNG_SIGNATURE)) {
      return { ext: 'png', mimeType: 'image/png' };
    }
    if (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return { ext: 'webp', mimeType: 'image/webp' };
    }
    return null;
  }

  private validateBuffer(
    buffer?: Buffer,
    declaredMime?: string,
    reportedSize?: number,
    allowMimeMismatch = false,
  ): DetectedImageFormat {
    if (!buffer || buffer.length === 0) {
      throw new BadRequestException('Image file is required');
    }

    if (
      (reportedSize !== undefined && reportedSize > MAX_IMAGE_SIZE_BYTES) ||
      buffer.length > MAX_IMAGE_SIZE_BYTES
    ) {
      throw new PayloadTooLargeException(
        'Image file exceeds maximum allowed size of 5 MB',
      );
    }

    const normalizedMime = this.normalizeMimeType(declaredMime);
    if (normalizedMime && !ALLOWED_MIME_TYPES.has(normalizedMime)) {
      throw new BadRequestException(
        'Only JPEG, PNG, and WebP images are supported',
      );
    }

    const detected = this.detectImageFormat(buffer);
    if (!detected) {
      throw new BadRequestException(
        normalizedMime === 'image/jpeg'
          ? 'Invalid or corrupted JPEG image file'
          : normalizedMime === 'image/png'
            ? 'Invalid or corrupted PNG image file'
            : normalizedMime === 'image/webp'
              ? 'Invalid or corrupted WebP image file'
              : 'Invalid or corrupted image file (JPEG, PNG, or WebP required)',
      );
    }

    if (!allowMimeMismatch && normalizedMime && normalizedMime !== detected.mimeType) {
      throw new BadRequestException(
        `Image content does not match declared MIME type (${normalizedMime})`,
      );
    }

    return detected;
  }

  private async saveBufferToDatabase(
    buffer: Buffer,
    format: DetectedImageFormat,
    originalFilename?: string,
  ): Promise<UploadedImageResult> {
    const id = randomUUID();
    const safeBase = originalFilename
      ? path.basename(originalFilename, path.extname(originalFilename)).slice(0, 80)
      : 'upload';
    const filename = `${safeBase || 'upload'}-${id}.${format.ext}`;

    const created = await this.prisma.mediaAsset.create({
      data: {
        id,
        filename,
        mimeType: format.mimeType,
        sizeBytes: buffer.length,
        data: Uint8Array.from(buffer),
      },
      select: {
        id: true,
        mimeType: true,
        sizeBytes: true,
      },
    });

    return {
      id: created.id,
      url: `/uploads/${created.id}.${format.ext}`,
      mimeType: created.mimeType,
      sizeBytes: created.sizeBytes,
    };
  }

  validateImage(file?: Express.Multer.File): 'jpg' | 'png' | 'webp' {
    const format = this.validateBuffer(
      file?.buffer,
      file?.mimetype,
      file?.size,
      false,
    );
    return format.ext;
  }

  async uploadImage(file?: Express.Multer.File): Promise<UploadedImageResult> {
    const format = this.validateBuffer(
      file?.buffer,
      file?.mimetype,
      file?.size,
      false,
    );
    const validatedFile = file as Express.Multer.File;

    return this.saveBufferToDatabase(
      validatedFile.buffer,
      format,
      validatedFile.originalname,
    );
  }

  async uploadBlob(dto: UploadBlobDto): Promise<UploadedImageResult> {
    const raw = dto.data?.trim();
    if (!raw) {
      throw new BadRequestException('Image blob data is required');
    }

    let declaredMime = dto.mimeType;
    let base64Body = raw;

    const dataUriMatch = raw.match(/^data:([^;]+);base64,(.+)$/i);
    if (dataUriMatch) {
      if (!declaredMime) {
        declaredMime = dataUriMatch[1];
      }
      base64Body = dataUriMatch[2];
    }

    const sanitizedBase64 = base64Body.replace(/\s+/g, '');
    if (!sanitizedBase64 || !/^[A-Za-z0-9+/=_-]+$/.test(sanitizedBase64)) {
      throw new BadRequestException('Invalid base64 image payload');
    }

    // Fast reject absurdly huge payloads before allocating full buffer
    if (sanitizedBase64.length > Math.ceil((MAX_IMAGE_SIZE_BYTES * 4) / 3) + 16) {
      throw new PayloadTooLargeException(
        'Image file exceeds maximum allowed size of 5 MB',
      );
    }

    const standardBase64 = sanitizedBase64.replace(/-/g, '+').replace(/_/g, '/');
    const buffer = Buffer.from(standardBase64, 'base64');

    const format = this.validateBuffer(
      buffer,
      declaredMime,
      buffer.length,
      true,
    );

    return this.saveBufferToDatabase(buffer, format, dto.filename);
  }

  async findMediaByKey(rawKey: string): Promise<StoredMediaAsset | null> {
    const cleanKey = path.basename(rawKey.trim());
    const idCandidate = cleanKey.replace(/\.[a-z0-9]+$/i, '');
    if (!UUID_REGEX.test(idCandidate)) {
      return null;
    }

    const media = await this.prisma.mediaAsset.findUnique({
      where: { id: idCandidate },
      select: {
        id: true,
        filename: true,
        mimeType: true,
        sizeBytes: true,
        data: true,
      },
    });

    if (!media) {
      return null;
    }

    return {
      ...media,
      data: Buffer.from(media.data),
    };
  }
}
