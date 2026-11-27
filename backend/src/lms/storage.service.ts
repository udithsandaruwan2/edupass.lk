import {
  BadRequestException,
  Injectable,
  PayloadTooLargeException,
} from '@nestjs/common';
import { mkdir, writeFile } from 'fs/promises';
import { extname, join } from 'path';
import { randomBytes } from 'crypto';

/** NFR-006 — 10MB LMS upload cap. */
export const LMS_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;

const ALLOWED_EXT = new Set([
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.txt',
  '.md',
  '.mp4',
  '.webm',
  '.mp3',
  '.wav',
  '.zip',
]);

@Injectable()
export class StorageService {
  private readonly uploadDir = join(process.cwd(), 'uploads');

  async saveFromString(content: string, extension = 'txt'): Promise<string> {
    const buf = Buffer.from(content, 'utf8');
    const saved = await this.saveBuffer(buf, `note.${extension}`);
    return saved.filePath;
  }

  async saveBuffer(buffer: Buffer, originalName: string): Promise<{
    filePath: string;
    publicUrl: string;
    bytes: number;
  }> {
    if (buffer.byteLength < 1) {
      throw new BadRequestException('Empty file');
    }
    if (buffer.byteLength > LMS_UPLOAD_MAX_BYTES) {
      throw new PayloadTooLargeException(
        `File exceeds ${LMS_UPLOAD_MAX_BYTES / (1024 * 1024)}MB limit`,
      );
    }
    let ext = extname(originalName || '').toLowerCase();
    if (!ext || !ALLOWED_EXT.has(ext)) {
      ext = '.bin';
    }
    await mkdir(this.uploadDir, { recursive: true });
    const name = `${randomBytes(12).toString('hex')}${ext}`;
    const abs = join(this.uploadDir, name);
    await writeFile(abs, buffer);
    const filePath = `uploads/${name}`;
    return {
      filePath,
      publicUrl: `/${filePath}`,
      bytes: buffer.byteLength,
    };
  }
}
