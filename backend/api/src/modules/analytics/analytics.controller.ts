import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  analyticsQuerySchema,
  type AnalyticsQuery,
  orderListQuerySchema,
} from '@pickuply/validation';
import { z } from 'zod';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser } from '../../common/auth/decorators.js';
import { ApiZodQuery } from '../../common/http/openapi.js';
import { ZodPipe } from '../../common/http/zod.pipe.js';
import { uuid } from '../../common/util/params.js';
import { OrdersService } from '../orders/orders.service.js';
import { AnalyticsService } from './analytics.service.js';

const restaurantOrdersQuery = orderListQuerySchema.extend({ branchId: z.uuid().optional() });

@ApiTags('manage: analytics & orders')
@ApiBearerAuth()
@Controller('manage/restaurants/:rid')
export class AnalyticsController {
  constructor(
    private readonly analytics: AnalyticsService,
    private readonly orders: OrdersService,
  ) {}

  @Get('analytics')
  @ApiZodQuery(analyticsQuerySchema as unknown as z.ZodObject)
  get(
    @CurrentUser() user: AuthUser,
    @Param('rid', uuid()) rid: string,
    @Query(new ZodPipe(analyticsQuerySchema)) q: AnalyticsQuery,
  ) {
    return this.analytics.restaurant(user, rid, q);
  }

  /** All orders of the restaurant (branches the caller may see), for the dashboard order table. */
  @Get('orders')
  @ApiZodQuery(restaurantOrdersQuery)
  list(
    @CurrentUser() user: AuthUser,
    @Param('rid', uuid()) rid: string,
    @Query(new ZodPipe(restaurantOrdersQuery)) q: z.infer<typeof restaurantOrdersQuery>,
  ) {
    return this.orders.listForRestaurant(user, rid, q);
  }
}
