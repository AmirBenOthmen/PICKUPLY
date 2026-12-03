import { HttpStatus, Injectable } from '@nestjs/common';
import type {
  CategoryInput,
  ProductAvailabilityInput,
  ProductInput,
  UpdateCategoryInput,
} from '@pickuply/validation';
import { AuditService } from '../../common/audit/audit.service.js';
import { AccessService } from '../../common/auth/access.service.js';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { Permission } from '../../common/auth/permissions.js';
import { AppError, notFound } from '../../common/http/app-error.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { productInclude } from './catalog-loader.js';

@Injectable()
export class MenuService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: AccessService,
    private readonly audit: AuditService,
  ) {}

  /** Full menu for the dashboard, including inactive categories and unavailable products. */
  async fullMenu(user: AuthUser, restaurantId: string) {
    await this.access.forRestaurant(user, restaurantId, Permission.MENU_AVAILABILITY);
    return this.prisma.category.findMany({
      where: { restaurantId },
      orderBy: { position: 'asc' },
      include: {
        products: {
          where: { deletedAt: null },
          orderBy: { position: 'asc' },
          include: { ...productInclude, branchOverrides: true },
        },
      },
    });
  }

  async createCategory(user: AuthUser, restaurantId: string, input: CategoryInput) {
    await this.access.forRestaurant(user, restaurantId, Permission.MENU_MANAGE);
    const menu =
      (await this.prisma.menu.findFirst({
        where: { restaurantId },
        orderBy: { createdAt: 'asc' },
      })) ?? (await this.prisma.menu.create({ data: { restaurantId, name: 'Menu' } }));
    return this.prisma.category.create({
      data: { ...input, description: input.description ?? null, restaurantId, menuId: menu.id },
    });
  }

  async updateCategory(user: AuthUser, categoryId: string, input: UpdateCategoryInput) {
    const category = await this.category(categoryId);
    await this.access.forRestaurant(user, category.restaurantId, Permission.MENU_MANAGE);
    return this.prisma.category.update({ where: { id: categoryId }, data: input });
  }

  async deleteCategory(user: AuthUser, categoryId: string) {
    const category = await this.category(categoryId);
    await this.access.forRestaurant(user, category.restaurantId, Permission.MENU_MANAGE);
    const products = await this.prisma.product.count({ where: { categoryId, deletedAt: null } });
    if (products > 0) {
      throw new AppError(
        'CATEGORY_NOT_EMPTY',
        'Move or delete the products of this category first',
        HttpStatus.CONFLICT,
        { products },
      );
    }
    // Soft-deleted products keep their category row for order history.
    await this.prisma.category.update({ where: { id: categoryId }, data: { isActive: false } });
    const history = await this.prisma.product.count({ where: { categoryId } });
    if (history === 0) await this.prisma.category.delete({ where: { id: categoryId } });
  }

  async createProduct(user: AuthUser, restaurantId: string, input: ProductInput) {
    await this.access.forRestaurant(user, restaurantId, Permission.MENU_MANAGE);
    await this.assertCategory(input.categoryId, restaurantId);
    const product = await this.prisma.product.create({
      data: {
        restaurantId,
        ...this.productFields(input),
        variants: {
          create: input.variants.map((v, i) => ({
            name: v.name,
            priceDelta: v.priceDelta,
            isDefault: v.isDefault,
            isAvailable: v.isAvailable,
            position: i,
          })),
        },
        extraGroups: {
          create: input.extraGroups.map((g, i) => ({
            name: g.name,
            minSelect: g.minSelect,
            maxSelect: g.maxSelect,
            position: i,
            extras: {
              create: g.extras.map((e, j) => ({
                name: e.name,
                priceDelta: e.priceDelta,
                isAvailable: e.isAvailable,
                position: j,
              })),
            },
          })),
        },
      },
      include: productInclude,
    });
    await this.audit.record({
      actorId: user.id,
      action: 'product.create',
      entityType: 'Product',
      entityId: product.id,
      restaurantId,
    });
    return product;
  }

  /** Full replacement: variants/groups/extras not present in the payload are removed. */
  async replaceProduct(user: AuthUser, productId: string, input: ProductInput) {
    const existing = await this.product(productId);
    await this.access.forRestaurant(user, existing.restaurantId, Permission.MENU_MANAGE);
    await this.assertCategory(input.categoryId, existing.restaurantId);

    await this.prisma.$transaction(async (tx) => {
      await tx.product.update({ where: { id: productId }, data: this.productFields(input) });

      // Children are matched by id within the same parent only, so ids from another product
      // can never be hijacked; unknown ids simply create new rows.
      const variantIds = new Set(
        (await tx.productVariant.findMany({ where: { productId }, select: { id: true } })).map(
          (v) => v.id,
        ),
      );
      const keepVariants = input.variants.flatMap((v) =>
        v.id && variantIds.has(v.id) ? [v.id] : [],
      );
      await tx.productVariant.deleteMany({ where: { productId, id: { notIn: keepVariants } } });
      for (const [i, v] of input.variants.entries()) {
        const data = {
          name: v.name,
          priceDelta: v.priceDelta,
          isDefault: v.isDefault,
          isAvailable: v.isAvailable,
          position: i,
        };
        if (v.id && variantIds.has(v.id))
          await tx.productVariant.update({ where: { id: v.id }, data });
        else await tx.productVariant.create({ data: { ...data, productId } });
      }

      const groupIds = new Set(
        (await tx.productExtraGroup.findMany({ where: { productId }, select: { id: true } })).map(
          (g) => g.id,
        ),
      );
      const keepGroups = input.extraGroups.flatMap((g) =>
        g.id && groupIds.has(g.id) ? [g.id] : [],
      );
      await tx.productExtraGroup.deleteMany({ where: { productId, id: { notIn: keepGroups } } });
      for (const [i, g] of input.extraGroups.entries()) {
        const groupData = {
          name: g.name,
          minSelect: g.minSelect,
          maxSelect: g.maxSelect,
          position: i,
        };
        const group =
          g.id && groupIds.has(g.id)
            ? await tx.productExtraGroup.update({ where: { id: g.id }, data: groupData })
            : await tx.productExtraGroup.create({ data: { ...groupData, productId } });
        const extraIds = new Set(
          (
            await tx.productExtra.findMany({ where: { groupId: group.id }, select: { id: true } })
          ).map((e) => e.id),
        );
        const keepExtras = g.extras.flatMap((e) => (e.id && extraIds.has(e.id) ? [e.id] : []));
        await tx.productExtra.deleteMany({
          where: { groupId: group.id, id: { notIn: keepExtras } },
        });
        for (const [j, e] of g.extras.entries()) {
          const data = {
            name: e.name,
            priceDelta: e.priceDelta,
            isAvailable: e.isAvailable,
            position: j,
          };
          if (e.id && extraIds.has(e.id))
            await tx.productExtra.update({ where: { id: e.id }, data });
          else await tx.productExtra.create({ data: { ...data, groupId: group.id } });
        }
      }
      await this.audit.record(
        {
          actorId: user.id,
          action: 'product.update',
          entityType: 'Product',
          entityId: productId,
          restaurantId: existing.restaurantId,
        },
        tx,
      );
    });
    return this.prisma.product.findUniqueOrThrow({
      where: { id: productId },
      include: productInclude,
    });
  }

  async setAvailability(user: AuthUser, productId: string, isAvailable: boolean) {
    const product = await this.product(productId);
    await this.access.forRestaurant(user, product.restaurantId, Permission.MENU_AVAILABILITY);
    return this.prisma.product.update({
      where: { id: productId },
      data: { isAvailable },
      select: { id: true, isAvailable: true },
    });
  }

  async setBranchAvailability(
    user: AuthUser,
    branchId: string,
    productId: string,
    input: ProductAvailabilityInput,
  ) {
    const access = await this.access.forBranch(user, branchId, Permission.MENU_AVAILABILITY);
    const product = await this.product(productId);
    if (product.restaurantId !== access.restaurantId) throw notFound('Product');
    if (input.priceOverride !== undefined) {
      // Changing prices is a menu-management right, not just availability.
      await this.access.forBranch(user, branchId, Permission.MENU_MANAGE);
    }
    const priceOverride = input.priceOverride === undefined ? undefined : input.priceOverride;
    return this.prisma.branchProduct.upsert({
      where: { branchId_productId: { branchId, productId } },
      create: {
        branchId,
        productId,
        isAvailable: input.isAvailable,
        priceOverride: priceOverride ?? null,
      },
      update: {
        isAvailable: input.isAvailable,
        ...(priceOverride !== undefined && { priceOverride }),
      },
    });
  }

  async deleteProduct(user: AuthUser, productId: string) {
    const product = await this.product(productId);
    await this.access.forRestaurant(user, product.restaurantId, Permission.MENU_MANAGE);
    await this.prisma.$transaction([
      this.prisma.product.update({
        where: { id: productId },
        data: { deletedAt: new Date(), isAvailable: false },
      }),
      this.prisma.favoriteProduct.deleteMany({ where: { productId } }),
    ]);
    await this.audit.record({
      actorId: user.id,
      action: 'product.delete',
      entityType: 'Product',
      entityId: productId,
      restaurantId: product.restaurantId,
    });
  }

  private productFields(input: ProductInput) {
    return {
      categoryId: input.categoryId,
      name: input.name,
      description: input.description ?? null,
      imageUrl: input.imageUrl ?? null,
      price: input.price,
      prepMinutes: input.prepMinutes,
      isAvailable: input.isAvailable,
      isFeatured: input.isFeatured,
      tags: input.tags,
      position: input.position,
    };
  }

  private async category(id: string) {
    const c = await this.prisma.category.findUnique({ where: { id } });
    if (!c) throw notFound('Category');
    return c;
  }

  private async product(id: string) {
    const p = await this.prisma.product.findFirst({ where: { id, deletedAt: null } });
    if (!p) throw notFound('Product');
    return p;
  }

  private async assertCategory(categoryId: string, restaurantId: string) {
    const c = await this.prisma.category.findFirst({ where: { id: categoryId, restaurantId } });
    if (!c) throw notFound('Category');
  }
}
