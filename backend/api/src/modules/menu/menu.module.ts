import { Module } from '@nestjs/common';
import { CatalogLoader } from './catalog-loader.js';
import { MenuController } from './menu.controller.js';
import { MenuService } from './menu.service.js';

@Module({
  controllers: [MenuController],
  providers: [MenuService, CatalogLoader],
  exports: [CatalogLoader],
})
export class MenuModule {}
