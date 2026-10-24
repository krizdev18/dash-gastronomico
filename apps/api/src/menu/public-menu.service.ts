import { Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@dash/db";
import { withLogoUrl } from "../locals/locals.service.js";
import { PrismaService } from "../prisma.service.js";

// Solo lo que el cliente puede pedir: disponible y con stock (o sin control de stock).
const visibleProduct = {
  available: true,
  OR: [{ stock: null }, { stock: { gt: 0 } }],
} satisfies Prisma.ProductWhereInput;

const productFields = {
  id: true,
  name: true,
  description: true,
  imageUrl: true,
  price: true,
  categoryId: true,
  optionGroups: {
    orderBy: { position: "asc" },
    select: {
      group: {
        select: {
          id: true,
          name: true,
          minSelect: true,
          maxSelect: true,
          options: {
            where: { available: true },
            orderBy: { position: "asc" },
            select: { id: true, name: true, priceDelta: true },
          },
        },
      },
    },
  },
} satisfies Prisma.ProductSelect;

/** Carta pública de un local, la que ve el cliente (y la que va a usar el agente de WhatsApp). */
@Injectable()
export class PublicMenuService {
  constructor(private readonly prisma: PrismaService) {}

  async getBySlug(slug: string) {
    const local = await this.prisma.db.local.findFirst({
      where: { slug, active: true },
      select: {
        id: true,
        slug: true,
        name: true,
        whatsappPhone: true,
        timezone: true,
        branding: true,
        logoUpdatedAt: true,
        orderTypes: true,
        openingHours: {
          orderBy: [{ dayOfWeek: "asc" }, { opensAt: "asc" }],
          select: { dayOfWeek: true, opensAt: true, closesAt: true },
        },
      },
    });
    if (!local) throw new NotFoundException("Carta no encontrada");

    const { id: localId, ...publicLocal } = withLogoUrl(local);
    const [categories, products] = await Promise.all([
      this.prisma.db.category.findMany({
        where: { localId },
        orderBy: [{ position: "asc" }, { name: "asc" }],
        select: { id: true, name: true },
      }),
      this.prisma.db.product.findMany({
        where: { localId, ...visibleProduct },
        orderBy: [{ position: "asc" }, { name: "asc" }],
        select: productFields,
      }),
    ]);

    const itemsOf = (categoryId: string | null) =>
      products
        .filter((product) => product.categoryId === categoryId)
        .map(({ categoryId: _categoryId, optionGroups, ...product }) => ({
          ...product,
          optionGroups: optionGroups.map(({ group }) => group),
        }));

    const sections: { id: string | null; name: string; products: ReturnType<typeof itemsOf> }[] =
      categories.map((category) => ({ ...category, products: itemsOf(category.id) }));
    // Los productos sin categoría van al final, en "Otros".
    sections.push({ id: null, name: "Otros", products: itemsOf(null) });

    return {
      local: publicLocal,
      categories: sections.filter((section) => section.products.length > 0),
    };
  }
}
