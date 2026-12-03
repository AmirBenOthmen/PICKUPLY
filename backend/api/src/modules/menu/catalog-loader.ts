import { Injectable } from '@nestjs/common';
import type { CatalogProduct } from '../../domain/pricing.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export const productInclude = {
  variants: { orderBy: { position: 'asc' } },
  extraGroups: {
    orderBy: { position: 'asc' },
    include: { extras: { orderBy: { position: 'asc' } } },
  },
} as const;

/**
 * Loads products as sold by one branch: restaurant-level data with the branch's availability
 * and price overrides applied. Used by the public menu and by order pricing, so both always
 * agree.
 */
@Injectable()
export class CatalogLoader {
  constructor(private readonly prisma: PrismaService) {}

  async forBranch(
    restaurantId: string,
    branchId: string | null,
    productIds?: readonly string[],
  ): Promise<Map<string, CatalogProduct & { categoryId: string }>> {
    const products = await this.prisma.product.findMany({
      where: {
        restaurantId,
        deletedAt: null,
        category: { isActive: true },
        ...(productIds ? { id: { in: [...productIds] } } : {}),
      },
      include: {
        ...productInclude,
        branchOverrides: branchId ? { where: { branchId } } : false,
      },
    });
    return new Map(
      products.map((p) => {
        const override = branchId ? p.branchOverrides[0] : undefined;
        return [
          p.id,
          {
            id: p.id,
            categoryId: p.categoryId,
            name: p.name,
            price: override?.priceOverride ?? p.price,
            isAvailable: p.isAvailable && (override?.isAvailable ?? true),
            prepMinutes: p.prepMinutes,
            variants: p.variants,
            extraGroups: p.extraGroups,
          },
        ];
      }),
    );
  }
}
