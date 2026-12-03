import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { restaurantSearchSchema, type RestaurantSearchQuery } from '@pickuply/validation';
import { z } from 'zod';
import { Public } from '../../common/auth/decorators.js';
import { ApiZodQuery } from '../../common/http/openapi.js';
import { ZodPipe } from '../../common/http/zod.pipe.js';
import { uuid } from '../../common/util/params.js';
import { CatalogService } from './catalog.service.js';

const menuQuery = z.object({ branchId: z.uuid().optional() });

/** Public discovery endpoints — guest browsing, no account required. */
@ApiTags('catalog')
@Public()
@Controller()
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('cuisines')
  cuisines() {
    return this.catalog.cuisines();
  }

  @Get('discover/home')
  home() {
    return this.catalog.home();
  }

  @Get('restaurants')
  @ApiZodQuery(restaurantSearchSchema)
  search(@Query(new ZodPipe(restaurantSearchSchema)) query: RestaurantSearchQuery) {
    return this.catalog.search(query);
  }

  @Get('restaurants/:idOrSlug')
  detail(@Param('idOrSlug') idOrSlug: string) {
    return this.catalog.detail(idOrSlug.slice(0, 80));
  }

  @Get('restaurants/:id/menu')
  @ApiZodQuery(menuQuery)
  menu(
    @Param('id', uuid()) id: string,
    @Query(new ZodPipe(menuQuery)) query: z.infer<typeof menuQuery>,
  ) {
    return this.catalog.menu(id, query.branchId ?? null);
  }
}
