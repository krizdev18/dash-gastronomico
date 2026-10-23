import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  allowedTransitions,
  boardColumn,
  canTransition,
  type OrderStatus,
  startOfLocalDay,
} from "@dash/core";
import type { Prisma } from "@dash/db";
import { PrismaService } from "../prisma.service.js";

const ACTIVE: OrderStatus[] = ["RECEIVED", "ACCEPTED", "PREPARING", "READY", "ON_THE_WAY"];

const boardSelect = {
  id: true,
  number: true,
  type: true,
  status: true,
  source: true,
  deliveryAddress: true,
  notes: true,
  total: true,
  createdAt: true,
  updatedAt: true,
  customer: { select: { name: true, phone: true } },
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
} satisfies Prisma.OrderSelect;

type BoardOrder = Prisma.OrderGetPayload<{ select: typeof boardSelect }>;

/** Suma lo que el panel necesita para mostrar el pedido: su columna y qué botones ofrecer. */
function toBoardOrder(order: BoardOrder) {
  return {
    ...order,
    column: boardColumn(order.status),
    allowedTransitions: allowedTransitions(order),
  };
}

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Tablero: los pedidos en curso y los entregados hoy (en la zona horaria del local). */
  async board(localId: string) {
    const local = await this.prisma.db.local.findUniqueOrThrow({
      where: { id: localId },
      select: { timezone: true },
    });
    const orders = await this.prisma.db.order.findMany({
      where: {
        localId,
        OR: [
          { status: { in: ACTIVE } },
          { status: "DELIVERED", updatedAt: { gte: startOfLocalDay(local.timezone) } },
        ],
      },
      orderBy: { createdAt: "asc" },
      select: boardSelect,
    });
    return orders.map(toBoardOrder);
  }

  /** Detalle con la historia de cambios. */
  async get(localId: string, id: string) {
    const order = await this.prisma.db.order.findUniqueOrThrow({
      where: { id, localId },
      select: {
        ...boardSelect,
        events: {
          orderBy: { createdAt: "asc" },
          select: {
            fromStatus: true,
            toStatus: true,
            actor: true,
            note: true,
            createdAt: true,
            actorUser: { select: { name: true } },
          },
        },
      },
    });
    return { ...toBoardOrder(order), events: order.events };
  }

  /**
   * Cambia el estado de un pedido. Valida la transición con el core, y si alguien lo cambió
   * mientras tanto (otra pestaña, otro empleado, el agente) responde 409 en lugar de pisarlo.
   */
  async transition(
    localId: string,
    id: string,
    to: OrderStatus,
    actor: { userId: string },
    note?: string,
  ) {
    const order = await this.prisma.db.order.findUnique({
      where: { id, localId },
      select: { status: true, type: true },
    });
    if (!order) throw new NotFoundException("Pedido no encontrado");
    if (!canTransition(order, to)) {
      throw new BadRequestException(`El pedido no puede pasar de ${order.status} a ${to}`);
    }

    await this.prisma.db.$transaction(async (tx) => {
      // Solo cambia si sigue en el estado que vimos: así dos cambios simultáneos no se pisan.
      const { count } = await tx.order.updateMany({
        where: { id, localId, status: order.status },
        data: { status: to },
      });
      if (count === 0) {
        throw new ConflictException("El pedido cambió mientras tanto. Actualizá y probá de nuevo.");
      }
      await tx.orderEvent.create({
        data: {
          orderId: id,
          fromStatus: order.status,
          toStatus: to,
          actor: "USER",
          actorUserId: actor.userId,
          note,
        },
      });
    });
    return this.get(localId, id);
  }
}
