import { z } from 'zod';

export const idSchema = z.uuid();

/** Integer minor units (millimes for TND). Max 1,000,000 TND per value. */
export const moneySchema = z.number().int().min(0).max(1_000_000_000);

/** Signed price adjustment for variants and extras. */
export const priceDeltaSchema = z.number().int().min(-1_000_000).max(1_000_000);

export const localeSchema = z.enum(['fr', 'en', 'ar']);

/** Tunisian mobile/landline (8 digits) with optional +216 prefix, or any E.164 number. */
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^(\+216)?[2-9]\d{7}$|^\+[1-9]\d{7,14}$/, 'Invalid phone number');

export const timeOfDaySchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:mm (24h)');

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type PaginationQuery = z.infer<typeof paginationSchema>;

export const slugSchema = z
  .string()
  .min(2)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lowercase letters, numbers and dashes only');
