import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  categorySchema,
  type CategoryInput,
  productAvailabilitySchema,
  type ProductAvailabilityInput,
  productSchema,
  type ProductInput,
  updateCategorySchema,
  type UpdateCategoryInput,
} from '@pickuply/validation';
import { z } from 'zod';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser } from '../../common/auth/decorators.js';
import { ApiZodBody } from '../../common/http/openapi.js';
import { ZodPipe } from '../../common/http/zod.pipe.js';
import { uuid } from '../../common/util/params.js';
import { MenuService } from './menu.service.js';

const availabilitySchema = z.object({ isAvailable: z.boolean() });

@ApiTags('manage: menu')
@ApiBearerAuth()
@Controller('manage')
export class MenuController {
  constructor(private readonly menu: MenuService) {}

  @Get('restaurants/:rid/menu')
  full(@CurrentUser() user: AuthUser, @Param('rid', uuid()) rid: string) {
    return this.menu.fullMenu(user, rid);
  }

  @Post('restaurants/:rid/categories')
  @ApiZodBody(categorySchema)
  createCategory(
    @CurrentUser() user: AuthUser,
    @Param('rid', uuid()) rid: string,
    @Body(new ZodPipe(categorySchema)) body: CategoryInput,
  ) {
    return this.menu.createCategory(user, rid, body);
  }

  @Patch('categories/:cid')
  @ApiZodBody(updateCategorySchema)
  updateCategory(
    @CurrentUser() user: AuthUser,
    @Param('cid', uuid()) cid: string,
    @Body(new ZodPipe(updateCategorySchema)) body: UpdateCategoryInput,
  ) {
    return this.menu.updateCategory(user, cid, body);
  }

  @Delete('categories/:cid')
  @HttpCode(204)
  async deleteCategory(@CurrentUser() user: AuthUser, @Param('cid', uuid()) cid: string) {
    await this.menu.deleteCategory(user, cid);
  }

  @Post('restaurants/:rid/products')
  @ApiZodBody(productSchema)
  createProduct(
    @CurrentUser() user: AuthUser,
    @Param('rid', uuid()) rid: string,
    @Body(new ZodPipe(productSchema)) body: ProductInput,
  ) {
    return this.menu.createProduct(user, rid, body);
  }

  @Put('products/:pid')
  @ApiZodBody(productSchema)
  replaceProduct(
    @CurrentUser() user: AuthUser,
    @Param('pid', uuid()) pid: string,
    @Body(new ZodPipe(productSchema)) body: ProductInput,
  ) {
    return this.menu.replaceProduct(user, pid, body);
  }

  @Patch('products/:pid/availability')
  @ApiZodBody(availabilitySchema)
  availability(
    @CurrentUser() user: AuthUser,
    @Param('pid', uuid()) pid: string,
    @Body(new ZodPipe(availabilitySchema)) body: z.infer<typeof availabilitySchema>,
  ) {
    return this.menu.setAvailability(user, pid, body.isAvailable);
  }

  @Delete('products/:pid')
  @HttpCode(204)
  async deleteProduct(@CurrentUser() user: AuthUser, @Param('pid', uuid()) pid: string) {
    await this.menu.deleteProduct(user, pid);
  }

  @Put('branches/:bid/products/:pid')
  @ApiZodBody(productAvailabilitySchema)
  branchProduct(
    @CurrentUser() user: AuthUser,
    @Param('bid', uuid()) bid: string,
    @Param('pid', uuid()) pid: string,
    @Body(new ZodPipe(productAvailabilitySchema)) body: ProductAvailabilityInput,
  ) {
    return this.menu.setBranchAvailability(user, bid, pid, body);
  }
}
