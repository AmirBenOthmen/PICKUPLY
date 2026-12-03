import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { AppError } from '../../common/http/app-error.js';
import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Detects the real image type from the file's magic bytes (never trust the extension/MIME). */
export function sniffImage(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (
    buf.length >= 8 &&
    buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  )
    return 'png';
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  )
    return 'webp';
  return null;
}

/**
 * Image storage. The local-disk driver is used in development and single-server deployments;
 * an S3-compatible driver can replace `save` without touching callers (see decisions D-039).
 */
@Injectable()
export class StorageService {
  constructor(@Inject(ENV) private readonly env: Env) {}

  get directory(): string {
    return resolve(this.env.UPLOAD_DIR);
  }

  async saveImage(buf: Buffer): Promise<{ url: string; bytes: number }> {
    if (buf.length === 0 || buf.length > MAX_UPLOAD_BYTES) {
      throw new AppError(
        'INVALID_UPLOAD',
        'Images must be between 1 byte and 5 MB',
        HttpStatus.PAYLOAD_TOO_LARGE,
      );
    }
    const ext = sniffImage(buf);
    if (!ext)
      throw new AppError(
        'UNSUPPORTED_IMAGE',
        'Only JPEG, PNG and WebP images are accepted',
        HttpStatus.UNSUPPORTED_MEDIA_TYPE,
      );
    await mkdir(this.directory, { recursive: true });
    const name = `${randomUUID()}.${ext}`;
    await writeFile(resolve(this.directory, name), buf);
    return {
      url: `${this.env.PUBLIC_API_URL.replace(/\/$/, '')}/uploads/${name}`,
      bytes: buf.length,
    };
  }
}
