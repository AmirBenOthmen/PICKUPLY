import { ORDER_ITEM_STATUSES, ORDER_STATUSES, PAYMENT_METHODS } from '@pickuply/shared-types';
import { z } from 'zod';
import { idSchema, paginationSchema } from './common.js';

export const cartItemSchema = z.object({
  productId: idSchema,
  variantId: idSchema.optional(),
  extraIds: z.array(idSchema).max(40).default([]),
  quantity: z.number().int().min(1).max(50),
  notes: z.string().trim().max(200).optional(),
});
export type CartItemInput = z.infer<typeof cartItemSchema>;

export const quoteOrderSchema = z.object({
  branchId: idSchema,
  items: z.array(cartItemSchema).min(1).max(50),
  promoCode: z.string().trim().toUpperCase().min(3).max(30).optional(),
});
export type QuoteOrderInput = z.infer<typeof quoteOrderSchema>;

/** Order entered by a cashier at the till: paid on the spot, no customer account, no promo code. */
export const counterOrderSchema = z.object({
  items: z.array(cartItemSchema).min(1).max(50),
  notes: z.string().trim().max(300).optional(),
});
export type CounterOrderInput = z.infer<typeof counterOrderSchema>;

/** Order number printed on the counter ticket ("42", "042" or "#042"). */
export const orderNumberSchema = z
  .string()
  .trim()
  .regex(/^#?\d{1,4}$/, 'Enter the number printed on your ticket')
  .transform((v) =>
    v
      .replace(/^#/, '')
      .replace(/^0+(?=\d)/, '')
      .padStart(3, '0'),
  );

export const createOrderSchema = quoteOrderSchema.extend({
  paymentMethod: z.enum(PAYMENT_METHODS).default('CASH_ON_PICKUP'),
  notes: z.string().trim().max(300).optional(),
});
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const orderTransitionSchema = z.object({
  to: z.enum(ORDER_STATUSES).exclude(['PENDING']),
  reason: z.string().trim().max(300).optional(),
  /** Optimistic concurrency: the version the client last saw. */
  expectedVersion: z.number().int().min(0).optional(),
});
export type OrderTransitionInput = z.infer<typeof orderTransitionSchema>;

/** Kitchen progress of one order line (D-069). */
export const orderItemStatusSchema = z.object({
  to: z.enum(ORDER_ITEM_STATUSES),
  /** Optimistic concurrency: the order version the client last saw. */
  expectedVersion: z.number().int().min(0).optional(),
});
export type OrderItemStatusInput = z.infer<typeof orderItemStatusSchema>;

export const cancelOrderSchema = z.object({
  reason: z.string().trim().max(300).optional(),
});
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;

export const pickupSchema = z.object({
  token: z.string().min(20).max(200),
});
export type PickupInput = z.infer<typeof pickupSchema>;

const statusListSchema = z
  .string()
  .transform((s) => s.split(',').filter(Boolean))
  .pipe(z.array(z.enum(ORDER_STATUSES)));

export const orderListQuerySchema = paginationSchema.extend({
  status: statusListSchema.optional(),
  q: z.string().trim().max(40).optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
});
export type OrderListQuery = z.infer<typeof orderListQuerySchema>;

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional(),
});
export type ReviewInput = z.infer<typeof reviewSchema>;
