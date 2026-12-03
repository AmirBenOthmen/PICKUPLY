import { z } from 'zod';
import { idSchema, moneySchema, priceDeltaSchema } from './common.js';

export const categorySchema = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(200).optional(),
  position: z.number().int().min(0).max(10_000).default(0),
  isActive: z.boolean().default(true),
});
export type CategoryInput = z.infer<typeof categorySchema>;
export const updateCategorySchema = categorySchema.partial();
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;

export const variantSchema = z.object({
  id: idSchema.optional(),
  name: z.string().trim().min(1).max(40),
  priceDelta: priceDeltaSchema.default(0),
  isDefault: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
});

export const extraSchema = z.object({
  id: idSchema.optional(),
  name: z.string().trim().min(1).max(60),
  priceDelta: priceDeltaSchema.default(0),
  isAvailable: z.boolean().default(true),
});

export const extraGroupSchema = z
  .object({
    id: idSchema.optional(),
    name: z.string().trim().min(1).max(60),
    minSelect: z.number().int().min(0).max(20).default(0),
    maxSelect: z.number().int().min(1).max(20).default(1),
    extras: z.array(extraSchema).min(1).max(40),
  })
  .refine((g) => g.minSelect <= g.maxSelect, { error: 'minSelect must be ≤ maxSelect' })
  .refine((g) => g.minSelect <= g.extras.length, {
    error: 'minSelect cannot exceed the number of extras',
  });

export const productSchema = z
  .object({
    categoryId: idSchema,
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().max(500).optional(),
    imageUrl: z.url().max(2048).optional(),
    price: moneySchema,
    prepMinutes: z.number().int().min(0).max(180).default(8),
    isAvailable: z.boolean().default(true),
    isFeatured: z.boolean().default(false),
    tags: z.array(z.string().trim().min(1).max(30)).max(10).default([]),
    position: z.number().int().min(0).max(10_000).default(0),
    variants: z.array(variantSchema).max(10).default([]),
    extraGroups: z.array(extraGroupSchema).max(10).default([]),
  })
  .refine((p) => p.variants.length === 0 || p.variants.filter((v) => v.isDefault).length <= 1, {
    error: 'At most one default variant',
  });
export type ProductInput = z.infer<typeof productSchema>;

export const productAvailabilitySchema = z.object({
  isAvailable: z.boolean(),
  /** Optional branch-specific price override (minor units). null removes the override. */
  priceOverride: moneySchema.nullable().optional(),
});
export type ProductAvailabilityInput = z.infer<typeof productAvailabilitySchema>;
