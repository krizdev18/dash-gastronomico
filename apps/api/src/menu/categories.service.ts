import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma.service.js";
import type { CreateCategory, UpdateCategory } from "./menu.schemas.js";

// Todas las consultas filtran por localId: un local nunca ve ni toca datos de otro.
@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  list(localId: string) {
    return this.prisma.db.category.findMany({
      where: { localId },
      orderBy: [{ position: "asc" }, { name: "asc" }],
      include: { _count: { select: { products: true } } },
    });
  }

  async create(localId: string, data: CreateCategory) {
    // Sin posición explícita, la categoría va al final.
    const position = data.position ?? (await this.prisma.db.category.count({ where: { localId } }));
    return this.prisma.db.category.create({ data: { ...data, position, localId } });
  }

  update(localId: string, id: string, data: UpdateCategory) {
    return this.prisma.db.category.update({ where: { id, localId }, data });
  }

  /** Los productos de la categoría no se borran: quedan sin categoría. */
  async remove(localId: string, id: string) {
    await this.prisma.db.category.delete({ where: { id, localId } });
  }
}
