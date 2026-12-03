import { MEMBER_ROLES, RESTAURANT_STATUSES } from '@pickuply/shared-types';
import { z } from 'zod';
import { say } from './messages.js';
import { emailSchema } from './auth.js';
import { idSchema, paginationSchema, phoneSchema, slugSchema, timeOfDaySchema } from './common.js';

const urlSchema = z.url().max(2048);

export const createRestaurantSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: slugSchema.optional(),
  description: z.string().trim().max(500).optional(),
  phone: phoneSchema.optional(),
  email: emailSchema.optional(),
  logoUrl: urlSchema.optional(),
  coverUrl: urlSchema.optional(),
  cuisineSlugs: z.array(slugSchema).max(5).default([]),
});
export type CreateRestaurantInput = z.infer<typeof createRestaurantSchema>;

export const updateRestaurantSchema = createRestaurantSchema.omit({ slug: true }).partial();
export type UpdateRestaurantInput = z.infer<typeof updateRestaurantSchema>;

export const restaurantStatusSchema = z.object({
  status: z.enum(RESTAURANT_STATUSES),
  reason: z.string().trim().max(300).optional(),
});
export type RestaurantStatusInput = z.infer<typeof restaurantStatusSchema>;

export const branchSchema = z.object({
  name: z.string().trim().min(2).max(80),
  street: z.string().trim().min(2).max(160),
  city: z.string().trim().min(2).max(80),
  governorate: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().max(10).optional(),
  country: z.string().length(2).toUpperCase().default('TN'),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  phone: phoneSchema.optional(),
  timezone: z.string().default('Africa/Tunis'),
  basePrepMinutes: z.number().int().min(1).max(180).default(12),
  acceptingOrders: z.boolean().default(true),
});
export type BranchInput = z.infer<typeof branchSchema>;
export const updateBranchSchema = branchSchema.partial();
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>;

const toMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

export const openingHoursSchema = z
  .array(
    z
      .object({
        dayOfWeek: z.number().int().min(0).max(6),
        opensAt: timeOfDaySchema,
        closesAt: timeOfDaySchema,
      })
      .refine((v) => toMinutes(v.opensAt) !== toMinutes(v.closesAt), {
        error: say('SAME_OPEN_CLOSE'),
      }),
  )
  .max(21);
export type OpeningHoursInput = z.infer<typeof openingHoursSchema>;

export const restaurantSearchSchema = paginationSchema.extend({
  q: z.string().trim().max(80).optional(),
  cuisine: slugSchema.optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().min(0.5).max(100).default(15),
  openNow: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  sort: z.enum(['recommended', 'distance', 'rating', 'prepTime']).default('recommended'),
});
export type RestaurantSearchQuery = z.infer<typeof restaurantSearchSchema>;

export const inviteEmployeeSchema = z.object({
  email: emailSchema,
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  role: z.enum(MEMBER_ROLES).exclude(['OWNER']),
  branchIds: z.array(idSchema).max(50).default([]),
});
export type InviteEmployeeInput = z.infer<typeof inviteEmployeeSchema>;

export const updateEmployeeSchema = z
  .object({
    role: z.enum(MEMBER_ROLES).exclude(['OWNER']),
    branchIds: z.array(idSchema).max(50),
    active: z.boolean(),
  })
  .partial();
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
