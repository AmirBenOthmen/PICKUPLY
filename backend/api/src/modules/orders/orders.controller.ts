import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  cancelOrderSchema,
  type CancelOrderInput,
  createOrderSchema,
  type CreateOrderInput,
  orderListQuerySchema,
  type OrderListQuery,
  orderNumberSchema,
  quoteOrderSchema,
  type QuoteOrderInput,
  reviewSchema,
  type ReviewInput,
} from '@pickuply/validation';
import { z } from 'zod';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser, Public } from '../../common/auth/decorators.js';
import { ApiZodBody, ApiZodQuery } from '../../common/http/openapi.js';
import { ZodPipe } from '../../common/http/zod.pipe.js';
import { uuid } from '../../common/util/params.js';
import { OrdersService } from './orders.service.js';

const idempotencyKey = z.string().trim().min(8).max(100).optional();

@ApiTags('orders (customer)')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  /** Price a cart; works for guests too (no promo per-customer check without an account). */
  @Public()
  @Post('quote')
  @HttpCode(200)
  @ApiZodBody(quoteOrderSchema)
  quote(
    @CurrentUser() user: AuthUser | undefined,
    @Body(new ZodPipe(quoteOrderSchema)) body: QuoteOrderInput,
  ) {
    return this.orders.quote(user, body);
  }

  @Post()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'Unique per checkout attempt; retries return the same order',
  })
  @ApiZodBody(createOrderSchema)
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(createOrderSchema)) body: CreateOrderInput,
    @Headers('idempotency-key') key: string | undefined,
  ) {
    return this.orders.create(user, body, new ZodPipe(idempotencyKey).transform(key));
  }

  @Get()
  @ApiZodQuery(orderListQuerySchema)
  list(
    @CurrentUser() user: AuthUser,
    @Query(new ZodPipe(orderListQuerySchema)) query: OrderListQuery,
  ) {
    return this.orders.listMine(user, query);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', uuid()) id: string) {
    return this.orders.getMine(user, id);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiZodBody(cancelOrderSchema)
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid()) id: string,
    @Body(new ZodPipe(cancelOrderSchema)) body: CancelOrderInput,
  ) {
    return this.orders.cancelMine(user, id, body.reason);
  }

  @Post(':id/review')
  @ApiZodBody(reviewSchema)
  review(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid()) id: string,
    @Body(new ZodPipe(reviewSchema)) body: ReviewInput,
  ) {
    return this.orders.review(user, id, body);
  }
}

@ApiTags('tracking (public)')
@Public()
@Controller('public/tracking')
export class TrackingController {
  constructor(private readonly orders: OrdersService) {}

  /** Rate limited: tokens are unguessable, this just keeps scanners away. */
  @Get(':token')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  track(@Param('token') token: string) {
    return this.orders.track(token.slice(0, 300));
  }
}

const numberParam = new ZodPipe(orderNumberSchema);

@ApiTags('tracking (public)')
@Public()
@Controller('public')
export class PublicCounterController {
  constructor(private readonly orders: OrdersService) {}

  /** Feature switches the apps read at startup (e.g. whether ordering from the app is on). */
  @Get('config')
  config() {
    return this.orders.publicConfig();
  }

  /** Branch shown on the table QR page. */
  @Get('branches/:bid')
  branch(@Param('bid', uuid()) bid: string) {
    return this.orders.branchPublic(bid).then((b) => ({
      id: b.id,
      name: b.name,
      restaurant: b.restaurant,
    }));
  }

  /**
   * Table QR: ticket number → tracking token of today's order at this branch. Numbers are short,
   * so this is rate limited; the tracking view contains no personal data.
   */
  @Get('branches/:bid/orders/:number')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  byNumber(@Param('bid', uuid()) bid: string, @Param('number') number: string) {
    return this.orders.trackingByNumber(bid, numberParam.transform(number));
  }
}
