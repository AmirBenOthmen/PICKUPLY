import { Controller, HttpStatus, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AccessService } from '../../common/auth/access.service.js';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser } from '../../common/auth/decorators.js';
import { Permission } from '../../common/auth/permissions.js';
import { AppError } from '../../common/http/app-error.js';
import { uuid } from '../../common/util/params.js';
import { MAX_UPLOAD_BYTES, StorageService } from './storage.service.js';

@ApiTags('manage: uploads')
@ApiBearerAuth()
@Controller('manage/restaurants/:rid/uploads')
export class UploadsController {
  constructor(
    private readonly storage: StorageService,
    private readonly access: AccessService,
  ) {}

  /** Uploads a menu/brand image (field `file`). Returns its public URL. */
  @Post()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } },
  })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 } }))
  async upload(
    @CurrentUser() user: AuthUser,
    @Param('rid', uuid()) rid: string,
    @UploadedFile() file: { buffer: Buffer } | undefined,
  ) {
    await this.access.forRestaurant(user, rid, Permission.MENU_MANAGE);
    if (!file) throw new AppError('INVALID_UPLOAD', 'Missing file field', HttpStatus.BAD_REQUEST);
    return this.storage.saveImage(file.buffer);
  }
}
