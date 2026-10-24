import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma.service.js";

/** Clientes del local: los que dejaron su WhatsApp al pedir (carta, panel o, después, el agente). */
@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Búsqueda para completar un pedido: por teléfono (si se escriben números) o por nombre.
   * Los que piden más seguido aparecen primero.
   */
  async search(localId: string, query: string) {
    const text = query.trim();
    const digits = text.replace(/\D/g, "");
    if (digits.length < 3 && text.length < 2) return [];
    const customers = await this.prisma.db.customer.findMany({
      where: {
        localId,
        ...(digits.length >= 3
          ? { phone: { contains: digits } }
          : { name: { contains: text, mode: "insensitive" } }),
      },
      orderBy: { orders: { _count: "desc" } },
      take: 6,
      select: {
        id: true,
        name: true,
        phone: true,
        address: true,
        _count: { select: { orders: true } },
      },
    });
    return customers.map(({ _count, ...customer }) => ({ ...customer, orders: _count.orders }));
  }
}
