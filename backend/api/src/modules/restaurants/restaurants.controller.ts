import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  branchSchema,
  type BranchInput,
  createRestaurantSchema,
  type CreateRestaurantInput,
  openingHoursSchema,
  type OpeningHoursInput,
  updateBranchSchema,
  type UpdateBranchInput,
  updateRestaurantSchema,
  type UpdateRestaurantInput,
} from '@pickuply/validation';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser } from '../../common/auth/decorators.js';
import { ApiZodBody } from '../../common/http/openapi.js';
import { ZodPipe } from '../../common/http/zod.pipe.js';
import { uuid } from '../../common/util/params.js';
import { RestaurantsService } from './restaurants.service.js';

@ApiTags('manage: restaurants')
@ApiBearerAuth()
@Controller()
export class RestaurantsController {
  constructor(private readonly restaurants: RestaurantsService) {}

  @Post('restaurants')
  @ApiZodBody(createRestaurantSchema)
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodPipe(createRestaurantSchema)) body: CreateRestaurantInput,
  ) {
    return this.restaurants.create(user, body);
  }

  @Get('manage/restaurants/:rid')
  get(@CurrentUser() user: AuthUser, @Param('rid', uuid()) rid: string) {
    return this.restaurants.get(user, rid);
  }

  @Patch('manage/restaurants/:rid')
  @ApiZodBody(updateRestaurantSchema)
  update(
    @CurrentUser() user: AuthUser,
    @Param('rid', uuid()) rid: string,
    @Body(new ZodPipe(updateRestaurantSchema)) body: UpdateRestaurantInput,
  ) {
    return this.restaurants.update(user, rid, body);
  }

  @Get('manage/restaurants/:rid/branches')
  branches(@CurrentUser() user: AuthUser, @Param('rid', uuid()) rid: string) {
    return this.restaurants.listBranches(user, rid);
  }

  @Post('manage/restaurants/:rid/branches')
  @ApiZodBody(branchSchema)
  createBranch(
    @CurrentUser() user: AuthUser,
    @Param('rid', uuid()) rid: string,
    @Body(new ZodPipe(branchSchema)) body: BranchInput,
  ) {
    return this.restaurants.createBranch(user, rid, body);
  }

  @Patch('manage/branches/:bid')
  @ApiZodBody(updateBranchSchema)
  updateBranch(
    @CurrentUser() user: AuthUser,
    @Param('bid', uuid()) bid: string,
    @Body(new ZodPipe(updateBranchSchema)) body: UpdateBranchInput,
  ) {
    return this.restaurants.updateBranch(user, bid, body);
  }

  @Delete('manage/branches/:bid')
  @HttpCode(204)
  async deleteBranch(@CurrentUser() user: AuthUser, @Param('bid', uuid()) bid: string) {
    await this.restaurants.deleteBranch(user, bid);
  }

  @Put('manage/branches/:bid/opening-hours')
  @ApiZodBody(openingHoursSchema)
  hours(
    @CurrentUser() user: AuthUser,
    @Param('bid', uuid()) bid: string,
    @Body(new ZodPipe(openingHoursSchema)) body: OpeningHoursInput,
  ) {
    return this.restaurants.setOpeningHours(user, bid, body);
  }
}
