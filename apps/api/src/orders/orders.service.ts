import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  allowedTransitions,
  type BoardColumn,
  boardColumn,
  canTransition,
  type OrderStatus,
  pathToColumn,
  reachableColumns,
  startOfLocalDay,
} from "@dash/core";
import type { Prisma } from "@dash/db";
import { PrismaService } from "../prisma.service.js";
import { TablesService } from "../tables/tables.service.js";
import { OrderCreationService } from "./order-creation.service.js";
import { OrderNotifierService } from "./order-notifier.service.js";
import type { StaffOrderInput } from "./orders.schemas.js";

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
  customerName: true,
  customer: { select: { name: true, phone: true } },
  tableSession: { select: { table: { select: { id: true, name: true } } } },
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

/** Suma lo que el panel necesita: su columna, a cuáles se puede arrastrar y qué acciones ofrecer. */
function toBoardOrder({ customerName, customer, tableSession, ...order }: BoardOrder) {
  // El nombre con el que se hizo el pedido; los pedidos de mostrador pueden no tener teléfono.
  const name = customerName ?? customer?.name ?? null;
  return {
    ...order,
    customer: name || customer ? { name, phone: customer?.phone ?? null } : null,
    table: tableSession?.table ?? null,
    column: boardColumn(order.status),
    reachableColumns: reachableColumns(order),
    allowedTransitions: allowedTransitions(order),
  };
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly creation: OrderCreationService,
    private readonly notifier: OrderNotifierService,
    private readonly tables: TablesService,
  ) {}

  /**
   * Pedido que carga alguien del local (teléfono o mostrador). Puede ser de cualquier modalidad que
   * el local tenga activa, incluida la mesa, y por defecto entra directo a la cocina.
   */
  async createFromPanel(localId: string, input: StaffOrderInput, actor: { userId: string }) {
    const local = await this.prisma.db.local.findUniqueOrThrow({
      where: { id: localId },
      select: { modules: true },
    });
    if (!(local.modules as string[]).includes(input.type)) {
      throw new BadRequestException("El local no tiene activa esa modalidad.");
    }
    // Para una mesa: se suma a su cuenta (y si estaba libre, queda ocupada).
    const tableSessionId = input.tableId
      ? await this.tables.sessionForOrder(localId, input.tableId)
      : null;
    const { id } = await this.creation.create({
      localId,
      type: input.type,
      source: "STAFF",
      createdBy: { actor: "USER", userId: actor.userId },
      customer: input.customer ?? {},
      address: input.type === "DELIVERY" ? input.address! : null,
      notes: input.notes ?? null,
      items: input.items,
      sendToKitchen: input.sendToKitchen,
      tableSessionId,
    });
    if (tableSessionId) await this.tables.afterOrder(tableSessionId);
    return this.get(localId, id);
  }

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

  /** Cambia el estado de un pedido un paso (por ejemplo, rechazarlo o cancelarlo). */
  async transition(
    localId: string,
    id: string,
    to: OrderStatus,
    actor: { userId: string },
    note?: string,
  ) {
    const order = await this.find(localId, id);
    if (!canTransition(order, to)) {
      throw new BadRequestException(`El pedido no puede pasar de ${order.status} a ${to}`);
    }
    await this.apply(localId, id, order.status, [to], actor, note);
    await this.notifier.statusChanged(id);
    if (order.tableSessionId) await this.tables.afterKitchen(order.tableSessionId);
    return this.get(localId, id);
  }

  /**
   * Lleva un pedido a una columna del tablero (lo que pasa al arrastrarlo). Puede ser más de un
   * paso, por ejemplo de "Pendiente" a "Listo": se aplican juntos y cada uno queda en la historia.
   */
  async move(localId: string, id: string, column: BoardColumn, actor: { userId: string }) {
    const order = await this.find(localId, id);
    const path = pathToColumn(order, column);
    if (!path) {
      throw new BadRequestException(`El pedido no puede pasar de ${order.status} a ${column}`);
    }
    await this.apply(localId, id, order.status, path, actor);
    await this.notifier.statusChanged(id);
    if (order.tableSessionId) await this.tables.afterKitchen(order.tableSessionId);
    return this.get(localId, id);
  }

  private async find(localId: string, id: string) {
    const order = await this.prisma.db.order.findUnique({
      where: { id, localId },
      select: { status: true, type: true, tableSessionId: true },
    });
    if (!order) throw new NotFoundException("Pedido no encontrado");
    return order;
  }

  /**
   * Aplica pasos ya validados por el core. Si alguien cambió el pedido mientras tanto (otra
   * pestaña, otro empleado, el agente) responde 409 en lugar de pisarlo.
   */
  private async apply(
    localId: string,
    id: string,
    from: OrderStatus,
    path: OrderStatus[],
    actor: { userId: string },
    note?: string,
  ) {
    await this.prisma.db.$transaction(async (tx) => {
      // Solo cambia si sigue en el estado que vimos: así dos cambios simultáneos no se pisan.
      const { count } = await tx.order.updateMany({
        where: { id, localId, status: from },
        data: { status: path.at(-1)! },
      });
      if (count === 0) {
        throw new ConflictException("El pedido cambió mientras tanto. Actualizá y probá de nuevo.");
      }
      // Un milisegundo entre pasos: dentro de una transacción now() es el mismo para todos, y la
      // historia se ordena por fecha.
      const at = Date.now();
      await tx.orderEvent.createMany({
        data: path.map((to, i) => ({
          orderId: id,
          fromStatus: i === 0 ? from : path[i - 1]!,
          toStatus: to,
          actor: "USER" as const,
          actorUserId: actor.userId,
          note,
          createdAt: new Date(at + i),
        })),
      });
    });
  }
}
