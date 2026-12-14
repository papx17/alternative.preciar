import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { resolveUploadsDir } from '../common/utils/uploads-path.util';

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

export interface UploadedImageResult {
  url: string;
}

@Injectable()
export class UploadsService {
  constructor(private readonly configService: ConfigService) {}

  validateImage(file?: Express.Multer.File): 'jpg' | 'png' | 'webp' {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Image file is required');
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES || file.buffer.length > MAX_IMAGE_SIZE_BYTES) {
      throw new PayloadTooLargeException(
        'Image file exceeds maximum allowed size of 5 MB',
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException(
        'Only JPEG, PNG, and WebP images are supported',
      );
    }

    const buf = file.buffer;

    if (file.mimetype === 'image/jpeg') {
      const isJpeg =
        buf.length >= 3 &&
        buf[0] === 0xff &&
        buf[1] === 0xd8 &&
        buf[2] === 0xff;
      if (!isJpeg) {
        throw new BadRequestException('Invalid or corrupted JPEG image file');
      }
      return 'jpg';
    }

    if (file.mimetype === 'image/png') {
      const isPng = buf.length >= 8 && buf.subarray(0, 8).equals(PNG_SIGNATURE);
      if (!isPng) {
        throw new BadRequestException('Invalid or corrupted PNG image file');
      }
      return 'png';
    }

    const isWebp =
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP';
    if (!isWebp) {
      throw new BadRequestException('Invalid or corrupted WebP image file');
    }
    return 'webp';
  }

  async uploadImage(file?: Express.Multer.File): Promise<UploadedImageResult> {
    const ext = this.validateImage(file);
    const validatedFile = file as Express.Multer.File;
    const filename = `${Date.now()}-${randomUUID()}.${ext}`;

    const supabaseUrl = this.configService.get<string>('SUPABASE_URL')?.trim();
    const supabaseServiceKey = this.configService
      .get<string>('SUPABASE_SERVICE_ROLE_KEY')
      ?.trim();

    if (supabaseUrl && supabaseServiceKey) {
      const bucket =
        this.configService.get<string>('SUPABASE_STORAGE_BUCKET')?.trim() ||
        'preciar-media';
      const storagePath = `price-reports/${filename}`;

      const supabase = createClient(supabaseUrl, supabaseServiceKey, {
        auth: { persistSession: false },
      });

      const { error: uploadError } = await supabase.storage
        .from(bucket)
        .upload(storagePath, validatedFile.buffer, {
          contentType: validatedFile.mimetype,
          upsert: false,
        });

      if (uploadError) {
        throw new InternalServerErrorException(
          `Supabase storage upload failed: ${uploadError.message}`,
        );
      }

      const { data: publicData } = supabase.storage
        .from(bucket)
        .getPublicUrl(storagePath);

      return { url: publicData.publicUrl };
    }

    const uploadsDir = resolveUploadsDir();
    await fs.promises.mkdir(uploadsDir, { recursive: true });
    await fs.promises.writeFile(
      path.join(uploadsDir, filename),
      validatedFile.buffer,
    );

    return { url: `/uploads/${filename}` };
  }
}
