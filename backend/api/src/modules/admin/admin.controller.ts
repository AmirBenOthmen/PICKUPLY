import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RESTAURANT_STATUSES, USER_STATUSES } from '@pickuply/shared-types';
import {
  paginationSchema,
  restaurantStatusSchema,
  type RestaurantStatusInput,
} from '@pickuply/validation';
import { z } from 'zod';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser, RequirePlatformRole } from '../../common/auth/decorators.js';
import { ApiZodBody, ApiZodQuery } from '../../common/http/openapi.js';
import { ZodPipe } from '../../common/http/zod.pipe.js';
import { uuid } from '../../common/util/params.js';
import { AdminService } from './admin.service.js';

const restaurantsQuery = paginationSchema.extend({
  status: z.enum(RESTAURANT_STATUSES).optional(),
  q: z.string().trim().max(80).optional(),
});
const usersQuery = paginationSchema.extend({ q: z.string().trim().max(80).optional() });
const auditQuery = paginationSchema.extend({
  restaurantId: z.uuid().optional(),
  action: z.string().max(60).optional(),
});
const userStatus = z.object({ status: z.enum(USER_STATUSES) });

@ApiTags('platform admin')
@ApiBearerAuth()
@RequirePlatformRole('SUPER_ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('stats')
  stats() {
    return this.admin.stats();
  }

  @Get('restaurants')
  @ApiZodQuery(restaurantsQuery)
  restaurants(@Query(new ZodPipe(restaurantsQuery)) q: z.infer<typeof restaurantsQuery>) {
    return this.admin.restaurants(q);
  }

  @Patch('restaurants/:id/status')
  @ApiZodBody(restaurantStatusSchema)
  restaurantStatus(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid()) id: string,
    @Body(new ZodPipe(restaurantStatusSchema)) body: RestaurantStatusInput,
  ) {
    return this.admin.setRestaurantStatus(user, id, body);
  }

  @Get('users')
  @ApiZodQuery(usersQuery)
  users(@Query(new ZodPipe(usersQuery)) q: z.infer<typeof usersQuery>) {
    return this.admin.users(q);
  }

  @Patch('users/:id/status')
  @ApiZodBody(userStatus)
  userStatus(
    @CurrentUser() user: AuthUser,
    @Param('id', uuid()) id: string,
    @Body(new ZodPipe(userStatus)) body: z.infer<typeof userStatus>,
  ) {
    return this.admin.setUserStatus(user, id, body.status);
  }

  @Get('plans')
  plans() {
    return this.admin.plans();
  }

  @Get('audit-logs')
  @ApiZodQuery(auditQuery)
  audit(@Query(new ZodPipe(auditQuery)) q: z.infer<typeof auditQuery>) {
    return this.admin.auditLogs(q);
  }
}
