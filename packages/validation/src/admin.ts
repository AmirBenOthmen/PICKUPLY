import { PROMOTION_TYPES } from '@pickuply/shared-types';
import { z } from 'zod';
import { idSchema, moneySchema } from './common.js';

const optionalDate = z.iso.datetime().nullable().optional();

export const promotionSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{3,30}$/, 'Letters, digits and dashes (3–30)'),
    title: z.string().trim().min(2).max(80),
    description: z.string().trim().max(300).nullable().optional(),
    type: z.enum(PROMOTION_TYPES),
    value: z.number().int().min(1),
    minSubtotal: moneySchema.default(0),
    maxDiscount: moneySchema.nullable().optional(),
    startsAt: optionalDate,
    endsAt: optionalDate,
    usageLimit: z.number().int().min(1).nullable().optional(),
    perCustomerLimit: z.number().int().min(1).nullable().optional(),
    isActive: z.boolean().default(true),
  })
  .refine((p) => p.type !== 'PERCENT' || p.value <= 100, {
    error: 'A percentage cannot exceed 100',
    path: ['value'],
  })
  .refine((p) => !p.startsAt || !p.endsAt || p.startsAt < p.endsAt, {
    error: 'End must be after start',
    path: ['endsAt'],
  });
export type PromotionInput = z.infer<typeof promotionSchema>;

export const analyticsQuerySchema = z
  .object({
    from: z.iso.date(),
    to: z.iso.date(),
    branchId: idSchema.optional(),
  })
  .refine((q) => q.from <= q.to, { error: '`from` must be before `to`' })
  .refine((q) => (Date.parse(q.to) - Date.parse(q.from)) / 86_400_000 <= 366, {
    error: 'Range is limited to one year',
  });
export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>;

export const planChangeSchema = z.object({
  planCode: z.string().trim().toUpperCase().min(2).max(30),
});
export type PlanChangeInput = z.infer<typeof planChangeSchema>;
