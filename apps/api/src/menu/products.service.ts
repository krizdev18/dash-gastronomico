import { BadRequestException, Injectable } from "@nestjs/common";
import type { Prisma } from "@dash/db";
import { PrismaService } from "../prisma.service.js";
import type { CreateProduct, UpdateProduct } from "./menu.schemas.js";

const withOptionGroups = {
  optionGroups: {
    orderBy: { position: "asc" },
    include: { group: { include: { options: { orderBy: { position: "asc" } } } } },
  },
} satisfies Prisma.ProductInclude;

type ProductWithGroups = Prisma.ProductGetPayload<{ include: typeof withOptionGroups }>;

/** Aplana la tabla intermedia: el producto devuelve directamente sus grupos con sus opciones. */
function toResponse({ optionGroups, ...product }: ProductWithGroups) {
  return { ...product, optionGroups: optionGroups.map(({ group }) => group) };
}

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(localId: string, categoryId?: string) {
    const products = await this.prisma.db.product.findMany({
      where: { localId, ...(categoryId && { categoryId }) },
      orderBy: [{ position: "asc" }, { name: "asc" }],
      include: withOptionGroups,
    });
    return products.map(toResponse);
  }

  async get(localId: string, id: string) {
    return toResponse(
      await this.prisma.db.product.findUniqueOrThrow({
        where: { id, localId },
        include: withOptionGroups,
      }),
    );
  }

  async create(localId: string, { optionGroupIds = [], ...data }: CreateProduct) {
    await this.assertBelongsToLocal(localId, data.categoryId, optionGroupIds);
    const position =
      data.position ??
      (await this.prisma.db.product.count({
        where: { localId, categoryId: data.categoryId ?? null },
      }));
    const product = await this.prisma.db.product.create({
      data: {
        ...data,
        position,
        localId,
        optionGroups: { create: optionGroupIds.map((groupId, i) => ({ groupId, position: i })) },
      },
      include: withOptionGroups,
    });
    return toResponse(product);
  }

  /** Si viene optionGroupIds, reemplaza los grupos del producto por esa lista (en ese orden). */
  async update(localId: string, id: string, { optionGroupIds, ...data }: UpdateProduct) {
    await this.assertBelongsToLocal(localId, data.categoryId, optionGroupIds ?? []);
    const product = await this.prisma.db.$transaction(async (tx) => {
      await tx.product.update({ where: { id, localId }, data });
      if (optionGroupIds) {
        await tx.productOptionGroup.deleteMany({ where: { productId: id } });
        await tx.productOptionGroup.createMany({
          data: optionGroupIds.map((groupId, i) => ({ productId: id, groupId, position: i })),
        });
      }
      return tx.product.findUniqueOrThrow({ where: { id }, include: withOptionGroups });
    });
    return toResponse(product);
  }

  async remove(localId: string, id: string) {
    await this.prisma.db.product.delete({ where: { id, localId } });
  }

  /** Evita que un producto apunte a una categoría o a grupos de opciones de otro local. */
  private async assertBelongsToLocal(
    localId: string,
    categoryId: string | null | undefined,
    groupIds: string[],
  ) {
    if (categoryId) {
      const found = await this.prisma.db.category.count({ where: { id: categoryId, localId } });
      if (!found) throw new BadRequestException("La categoría no existe en este local");
    }
    if (groupIds.length) {
      const found = await this.prisma.db.optionGroup.count({
        where: { id: { in: groupIds }, localId },
      });
      if (found !== groupIds.length)
        throw new BadRequestException("Algún grupo de opciones no existe en este local");
    }
  }
}
