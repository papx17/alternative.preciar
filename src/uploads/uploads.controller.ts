import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UploadBlobDto } from './dto/upload-blob.dto';
import {
  MAX_IMAGE_SIZE_BYTES,
  UploadedImageResult,
  UploadsService,
} from './uploads.service';

@ApiTags('Uploads')
@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post('image')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_IMAGE_SIZE_BYTES },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
      required: ['file'],
    },
  })
  @ApiOperation({
    summary: 'Upload proof or product image as binary blob into PostgreSQL',
  })
  @ApiResponse({ status: 201, description: 'Uploaded image URL' })
  @ApiResponse({ status: 400, description: 'Invalid image file' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 413, description: 'File exceeds 5 MB' })
  uploadImage(
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<UploadedImageResult> {
    return this.uploadsService.uploadImage(file);
  }

  @Post('blob')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({
    summary:
      'Upload base64/data-URI encoded image blob directly into PostgreSQL',
  })
  @ApiResponse({ status: 201, description: 'Uploaded image URL' })
  @ApiResponse({ status: 400, description: 'Invalid image payload' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 413, description: 'Image exceeds 5 MB' })
  uploadBlob(@Body() dto: UploadBlobDto): Promise<UploadedImageResult> {
    return this.uploadsService.uploadBlob(dto);
  }

  @Get(':key')
  @ApiOperation({
    summary: 'Stream stored image blob by UUID/filename from PostgreSQL',
  })
  @ApiResponse({ status: 200, description: 'Binary image stream' })
  @ApiResponse({ status: 404, description: 'Image not found' })
  async getImage(
    @Param('key') key: string,
    @Res() res: Response,
  ): Promise<void> {
    const media = await this.uploadsService.findMediaByKey(key);
    if (!media) {
      throw new NotFoundException('Image not found');
    }

    res.setHeader('Content-Type', media.mimeType);
    res.setHeader('Content-Length', String(media.sizeBytes));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.send(media.data);
  }
}
