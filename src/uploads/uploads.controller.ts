import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
  Res,
  UseGuards,
  Body,
} from '@nestjs/common'
import type { Response } from 'express'
import { randomUUID } from 'node:crypto'

import { JwtAuthGuard } from '../auth/jwt-auth.guard'
import { UploadImageDto } from '../cms/cms.dto'
import { StorageService } from '../storage/storage.service'

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
}

const MAX_BYTES = 5 * 1024 * 1024 // 5 MB

/**
 * Persists uploaded images directly in MongoDB (`deepkala_media`) so media
 * survives ephemeral container restarts and redeploys on Render.
 */
@Controller()
export class UploadsController {
  constructor(private readonly storage: StorageService) {}

  @UseGuards(JwtAuthGuard)
  @Post('admin/uploads')
  async upload(@Body() dto: UploadImageDto) {
    const match = /^data:(image\/[a-zA-Z+]+);base64,(.+)$/.exec(dto.dataUrl)
    if (!match) {
      throw new BadRequestException('Invalid image data URL.')
    }
    const mime = match[1].toLowerCase()
    const ext = MIME_TO_EXT[mime]
    if (!ext) {
      throw new BadRequestException('Unsupported image format. Use PNG, JPEG, WebP, or GIF.')
    }
    const buffer = Buffer.from(match[2], 'base64')
    if (buffer.length > MAX_BYTES) {
      throw new BadRequestException('Image exceeds the 5 MB upload limit.')
    }

    const id = `${randomUUID()}.${ext}`
    await this.storage.saveMedia({
      id,
      filename: dto.filename || id,
      mime,
      size: buffer.length,
      data: buffer,
    })

    return {
      id,
      url: `/api/uploads/${id}`,
      size: buffer.length,
      mime,
    }
  }

  @Get('uploads/:id')
  async serve(@Param('id') id: string, @Res() res: Response) {
    const doc = await this.storage.getMedia(id)
    if (!doc) throw new NotFoundException('Media not found.')
    res.setHeader('Content-Type', doc.mime)
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    res.setHeader('Content-Length', String(doc.size))
    res.end(doc.data)
  }

  @UseGuards(JwtAuthGuard)
  @Delete('admin/uploads/:id')
  async remove(@Param('id') id: string) {
    await this.storage.deleteMedia(id)
    return { deleted: id }
  }
}
