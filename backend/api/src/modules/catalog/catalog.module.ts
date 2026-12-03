import { Module } from '@nestjs/common';
import { MenuModule } from '../menu/menu.module.js';
import { CatalogController } from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';

@Module({
  imports: [MenuModule],
  controllers: [CatalogController],
  providers: [CatalogService],
})
export class CatalogModule {}
