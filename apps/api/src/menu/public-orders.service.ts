import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { OrderCreationService } from "../orders/order-creation.service.js";
import { PrismaService } from "../prisma.service.js";
import type { PublicOrderInput } from "./public-orders.schemas.js";

/** Pedidos que hace el cliente desde la carta online (sin login) y su seguimiento. */
@Injectable()
export class PublicOrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrderCreationService,
  ) {}

  async create(slug: string, input: PublicOrderInput) {
    const local = await this.prisma.db.local.findFirst({
      where: { slug, active: true },
      select: { id: true, orderTypes: true },
    });
    if (!local) throw new NotFoundException("Carta no encontrada");
    if (!local.orderTypes.includes(input.type)) {
      throw new BadRequestException(
        input.type === "DELIVERY"
          ? "Este local no hace envíos."
          : "Este local no toma pedidos para retirar.",
      );
    }

    const { number, trackingCode } = await this.orders.create({
      localId: local.id,
      type: input.type,
      source: "MENU",
      createdBy: { actor: "CUSTOMER" },
      customer: input.customer,
      address: input.type === "DELIVERY" ? input.address! : null,
      notes: input.notes ?? null,
      items: input.items,
    });
    return { number, trackingCode };
  }

  /** Seguimiento: lo que el cliente ve de su pedido. Sin teléfono ni datos internos. */
  async track(slug: string, code: string) {
    const order = await this.prisma.db.order.findFirst({
      where: { trackingCode: code, local: { slug } },
      select: {
        number: true,
        type: true,
        status: true,
        deliveryAddress: true,
        notes: true,
        total: true,
        createdAt: true,
        customerName: true,
        items: {
          orderBy: { id: "asc" },
          select: {
            productName: true,
            quantity: true,
            unitPrice: true,
            options: true,
            notes: true,
          },
        },
        events: {
          orderBy: { createdAt: "asc" },
          select: { toStatus: true, createdAt: true },
        },
      },
    });
    if (!order) throw new NotFoundException("Pedido no encontrado");
    return order;
  }
}
