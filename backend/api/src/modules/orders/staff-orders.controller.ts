import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  counterOrderSchema,
  type CounterOrderInput,
  orderItemStatusSchema,
  type OrderItemStatusInput,
  orderListQuerySchema,
  type OrderListQuery,
  orderTransitionSchema,
  type OrderTransitionInput,
  pickupSchema,
  type PickupInput,
} from '@pickuply/validation';
import { z } from 'zod';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser } from '../../common/auth/decorators.js';
import { ApiZodBody, ApiZodQuery } from '../../common/http/openapi.js';
import { ZodPipe } from '../../common/http/zod.pipe.js';
import { uuid } from '../../common/util/params.js';
import { pickLang } from '../tracking-page/render.js';
import { OrdersService } from './orders.service.js';

const idempotencyKey = z.string().trim().min(8).max(100).optional();
const statsQuery = z.object({ date: z.iso.date().optional() });

@ApiTags('orders (staff)')
@ApiBearerAuth()
@Controller('staff')
export class StaffOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get('branches/:bid/orders')
  @ApiZodQuery(orderListQuerySchema)
  list(
    @CurrentUser() user: AuthUser,
    @Param('bid', uuid()) bid: string,
    @Query(new ZodPipe(orderListQuerySchema)) query: OrderListQuery,
  ) {
    return this.orders.listForBranch(user, bid, query);
  }

  /** Till: the cashier enters a walk-in order, takes the payment and prints the ticket (D-068). */
  @Post('branches/:bid/orders')
  @Throttle({ default: { limit: 120, ttl: 60_000 } })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'Unique per sale; retries return the same order',
  })
  @ApiZodBody(counterOrderSchema)
  createCounter(
    @CurrentUser() user: AuthUser,
    @Param('bid', uuid()) bid: string,
    @Body(new ZodPipe(counterOrderSchema)) body: CounterOrderInput,
    @Headers('idempotency-key') key: string | undefined,
  ) {
    return this.orders.createCounter(user, bid, body, new ZodPipe(idempotencyKey).transform(key));
  }

  @Get('orders/:id')
  get(@CurrentUser() user: AuthUser, @Param('id', uuid()) id: string) {
    return this.orders.getForStaff(user, id);
  }

  @Post('orders/:id/transitions')
  @HttpCode(200)
  @ApiZodBody(orderTransitionSchema)
  transition(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid()) id: string,
    @Body(new ZodPipe(orderTransitionSchema)) body: OrderTransitionInput,
  ) {
    return this.orders.transition(user, id, body);
  }

  /** Kitchen progress of one line; the order follows its lines (D-069). */
  @Post('orders/:id/items/:itemId/status')
  @HttpCode(200)
  @ApiZodBody(orderItemStatusSchema)
  itemStatus(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid()) id: string,
    @Param('itemId', uuid()) itemId: string,
    @Body(new ZodPipe(orderItemStatusSchema)) body: OrderItemStatusInput,
  ) {
    return this.orders.setItemStatus(user, id, itemId, body);
  }

  /** Customer ticket as printable HTML (80 mm), with the table QR code (D-069). */
  @Get('orders/:id/receipt')
  receipt(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid()) id: string,
    @Headers('accept-language') acceptLanguage: string | undefined,
  ) {
    return this.orders.receipt(user, id, pickLang(acceptLanguage));
  }

  @Post('branches/:bid/pickups')
  @HttpCode(200)
  @ApiZodBody(pickupSchema)
  pickup(
    @CurrentUser() user: AuthUser,
    @Param('bid', uuid()) bid: string,
    @Body(new ZodPipe(pickupSchema)) body: PickupInput,
  ) {
    return this.orders.pickup(user, bid, body.token);
  }

  @Get('branches/:bid/stats')
  @ApiZodQuery(statsQuery)
  stats(
    @CurrentUser() user: AuthUser,
    @Param('bid', uuid()) bid: string,
    @Query(new ZodPipe(statsQuery)) query: z.infer<typeof statsQuery>,
  ) {
    return this.orders.branchStats(user, bid, query.date);
  }
}
