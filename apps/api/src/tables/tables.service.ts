import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  areaRows,
  blocksClosing,
  canTransition,
  deliveredOnClose,
  firstFreeCell,
  fitToColumns,
  fromCents,
  inProgressForTable,
  nextTableName,
  nextTableStatus,
  type OrderStatus,
  statusAfterKitchen,
  statusAfterOrder,
  tableBill,
  tableNeedsAttention,
  type TableStatus,
} from "@dash/core";
import { Prisma } from "@dash/db";
import { PrismaService } from "../prisma.service.js";
import type {
  CreateAreaInput,
  CreateTableInput,
  PlaceTableInput,
  UpdateAreaInput,
  UpdateTableInput,
} from "./tables.schemas.js";

const sessionSelect = {
  id: true,
  status: true,
  guests: true,
  openedAt: true,
  statusChangedAt: true,
  orders: { select: { status: true, total: true } },
} satisfies Prisma.TableSessionSelect;

type SessionRow = Prisma.TableSessionGetPayload<{ select: typeof sessionSelect }>;

/** La cuenta en pesos. Los totales llegan como Decimal: el core los recibe como texto. */
const bill = (orders: { status: OrderStatus; total: Prisma.Decimal }[]) =>
  fromCents(tableBill(orders.map(({ status, total }) => ({ status, total: total.toString() }))));

/** Lo que el panel muestra de una mesa ocupada: cómo va, qué sigue y cuánto lleva la cuenta. */
function toSession({ orders, ...session }: SessionRow, now: number) {
  const minutesInStatus = Math.max(
    0,
    Math.floor((now - session.statusChangedAt.getTime()) / 60_000),
  );
  return {
    ...session,
    minutesInStatus,
    next: nextTableStatus(session.status),
    needsAttention: tableNeedsAttention(session.status, minutesInStatus),
    orders: orders.filter((order) => order.status !== "CANCELLED" && order.status !== "REJECTED")
      .length,
    inKitchen: orders.filter((order) => blocksClosing(order.status)).length,
    ready: orders.filter((order) => order.status === "READY").length,
    total: String(bill(orders)),
  };
}

/** Un nombre repetido (de sector o de mesa) llega como P2002: se avisa cuál, para el formulario. */
function duplicateName(error: unknown, message: string): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    throw new ConflictException({
      statusCode: 409,
      message,
      issues: [{ path: "name", message }],
    });
  }
  throw error;
}

/**
 * El salón: sectores, mesas y sus ocupaciones. Las reglas (recorrido, cuenta, cuadrícula) salen de
 * @dash/core. Los pedidos de mesa avisan acá cuando se cargan y cuando la cocina los entrega.
 */
@Injectable()
export class TablesService {
  constructor(private readonly prisma: PrismaService) {}

  /** El salón en vivo: cada sector con sus mesas en su lugar y, si están ocupadas, cómo van. */
  async floor(localId: string) {
    const areas = await this.prisma.db.tableArea.findMany({
      where: { localId },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        position: true,
        columns: true,
        tables: {
          orderBy: [{ y: "asc" }, { x: "asc" }],
          select: {
            id: true,
            name: true,
            seats: true,
            x: true,
            y: true,
            sessions: { where: { closedAt: null }, take: 1, select: sessionSelect },
          },
        },
      },
    });
    const now = Date.now();
    return {
      areas: areas.map(({ tables, ...area }) => ({
        ...area,
        rows: areaRows(tables),
        tables: tables.map(({ sessions: [session], ...table }) => ({
          ...table,
          session: session ? toSession(session, now) : null,
        })),
      })),
    };
  }

  /** Una mesa con su ocupación abierta y los pedidos que forman la cuenta. */
  async table(localId: string, tableId: string) {
    const table = await this.prisma.db.table.findFirst({
      where: { id: tableId, localId },
      select: {
        id: true,
        name: true,
        seats: true,
        area: { select: { id: true, name: true } },
        sessions: {
          where: { closedAt: null },
          take: 1,
          select: {
            ...sessionSelect,
            orders: {
              orderBy: { createdAt: "asc" },
              select: {
                id: true,
                number: true,
                status: true,
                total: true,
                notes: true,
                createdAt: true,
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
              },
            },
          },
        },
      },
    });
    if (!table) throw new NotFoundException("Mesa no encontrada");
    const {
      sessions: [session],
      ...rest
    } = table;
    return {
      ...rest,
      session: session ? { ...toSession(session, Date.now()), orderList: session.orders } : null,
    };
  }

  // ── Cómo está armado el salón (dueño y encargado) ──

  async createArea(localId: string, input: CreateAreaInput) {
    const position = await this.prisma.db.tableArea.count({ where: { localId } });
    try {
      return await this.prisma.db.tableArea.create({
        data: { localId, name: input.name, columns: input.columns, position },
        select: { id: true, name: true, columns: true, position: true },
      });
    } catch (error) {
      duplicateName(error, `Ya hay un sector “${input.name}”.`);
    }
  }

  /** Si el sector se angosta, las mesas que quedan afuera pasan a la primera celda libre. */
  async updateArea(localId: string, areaId: string, input: UpdateAreaInput) {
    const area = await this.findArea(localId, areaId);
    try {
      await this.prisma.db.$transaction(async (tx) => {
        await tx.tableArea.update({
          where: { id: areaId },
          data: { name: input.name, columns: input.columns, position: input.position },
        });
        if (input.columns !== undefined && input.columns < area.columns) {
          const tables = await tx.table.findMany({
            where: { areaId },
            orderBy: [{ y: "asc" }, { x: "asc" }],
            select: { id: true, x: true, y: true },
          });
          for (const { id, x, y } of fitToColumns(tables, input.columns)) {
            await tx.table.update({ where: { id }, data: { x, y } });
          }
        }
      });
    } catch (error) {
      duplicateName(error, `Ya hay un sector “${input.name}”.`);
    }
    return this.floor(localId);
  }

  /** Borra el sector con sus mesas. Si alguna está ocupada, no: primero hay que cerrarla. */
  async deleteArea(localId: string, areaId: string) {
    await this.findArea(localId, areaId);
    const busy = await this.prisma.db.tableSession.count({
      where: { closedAt: null, table: { areaId } },
    });
    if (busy > 0) {
      throw new ConflictException("Hay mesas ocupadas en este sector. Cerralas antes de borrarlo.");
    }
    await this.prisma.db.tableArea.delete({ where: { id: areaId } });
  }

  async createTable(localId: string, input: CreateTableInput) {
    const area = await this.findArea(localId, input.areaId);
    const [names, cells] = await Promise.all([
      this.prisma.db.table.findMany({ where: { localId }, select: { name: true } }),
      this.prisma.db.table.findMany({
        where: { areaId: area.id },
        select: { x: true, y: true },
      }),
    ]);
    const name = input.name ?? nextTableName(names.map((table) => table.name));
    try {
      return await this.prisma.db.table.create({
        data: {
          localId,
          areaId: area.id,
          name,
          seats: input.seats,
          ...firstFreeCell(cells, area.columns),
        },
        select: { id: true, name: true, seats: true, x: true, y: true, areaId: true },
      });
    } catch (error) {
      duplicateName(error, `Ya hay una mesa “${name}”.`);
    }
  }

  async updateTable(localId: string, tableId: string, input: UpdateTableInput) {
    await this.findTable(localId, tableId);
    try {
      return await this.prisma.db.table.update({
        where: { id: tableId },
        data: { name: input.name, seats: input.seats },
        select: { id: true, name: true, seats: true, x: true, y: true, areaId: true },
      });
    } catch (error) {
      duplicateName(error, `Ya hay una mesa “${input.name}”.`);
    }
  }

  /**
   * Lleva la mesa a una celda (de su sector o de otro). Si ahí hay otra mesa, intercambian lugar:
   * así se reacomoda el salón arrastrando, sin tener que liberar celdas antes.
   */
  async placeTable(localId: string, tableId: string, input: PlaceTableInput) {
    const table = await this.findTable(localId, tableId);
    const area = await this.findArea(localId, input.areaId);
    if (input.x >= area.columns) {
      throw new BadRequestException(`El sector tiene ${area.columns} columnas.`);
    }
    await this.prisma.db.$transaction(async (tx) => {
      const occupant = await tx.table.findFirst({
        where: { areaId: area.id, x: input.x, y: input.y, id: { not: tableId } },
        select: { id: true },
      });
      if (occupant) {
        await tx.table.update({
          where: { id: occupant.id },
          data: { areaId: table.areaId, x: table.x, y: table.y },
        });
      }
      await tx.table.update({
        where: { id: tableId },
        data: { areaId: area.id, x: input.x, y: input.y },
      });
    });
    return this.floor(localId);
  }

  async deleteTable(localId: string, tableId: string) {
    await this.findTable(localId, tableId);
    if (await this.prisma.db.tableSession.count({ where: { openTableId: tableId } })) {
      throw new ConflictException("La mesa está ocupada. Cerrala antes de borrarla.");
    }
    await this.prisma.db.table.delete({ where: { id: tableId } });
  }

  // ── El día a día (cualquiera del local) ──

  /** Llegaron: la mesa queda ocupada, esperando que alguien la atienda. */
  async open(localId: string, tableId: string, guests?: number) {
    await this.findTable(localId, tableId);
    try {
      await this.prisma.db.tableSession.create({
        data: { localId, tableId, openTableId: tableId, guests },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ConflictException("La mesa ya está ocupada.");
      }
      throw error;
    }
    return this.table(localId, tableId);
  }

  /** El personal marca cómo va la mesa. Si ya estaba en ese estado, no se reinicia el tiempo. */
  async setStatus(localId: string, tableId: string, status: TableStatus) {
    const session = await this.openSession(localId, tableId);
    if (session.status !== status) {
      await this.prisma.db.tableSession.update({
        where: { id: session.id },
        data: { status, statusChangedAt: new Date() },
      });
    }
    return this.table(localId, tableId);
  }

  /**
   * Cierra la cuenta y libera la mesa. No se puede con pedidos todavía en la cocina; lo que está
   * listo y nadie marcó como entregado se da por entregado (queda en la historia del pedido).
   */
  async close(localId: string, tableId: string, actor: { userId: string }) {
    const { id } = await this.openSession(localId, tableId);
    const total = await this.prisma.db.$transaction(async (tx) => {
      const orders = await tx.order.findMany({
        where: { tableSessionId: id },
        select: { id: true, status: true, type: true, total: true },
      });
      const inKitchen = orders.filter((order) => blocksClosing(order.status)).length;
      if (inKitchen > 0) {
        throw new ConflictException(
          inKitchen === 1
            ? "Hay un pedido en la cocina. Entregalo o cancelalo antes de cerrar la mesa."
            : `Hay ${inKitchen} pedidos en la cocina. Entregalos o cancelalos antes de cerrar la mesa.`,
        );
      }
      const at = Date.now();
      for (const order of orders) {
        if (!deliveredOnClose(order.status) || !canTransition(order, "DELIVERED")) continue;
        await tx.order.update({ where: { id: order.id }, data: { status: "DELIVERED" } });
        await tx.orderEvent.create({
          data: {
            orderId: order.id,
            fromStatus: order.status,
            toStatus: "DELIVERED",
            actor: "USER",
            actorUserId: actor.userId,
            note: "Entregado al cerrar la mesa",
            createdAt: new Date(at),
          },
        });
        order.status = "DELIVERED";
      }
      const total = bill(orders);
      // Solo cierra si sigue abierta: si otro la cerró mientras tanto, no se cierra dos veces.
      const { count } = await tx.tableSession.updateMany({
        where: { id, closedAt: null },
        data: { closedAt: new Date(at), openTableId: null, total },
      });
      if (count === 0) throw new ConflictException("La mesa ya se cerró.");
      return total;
    });
    return { total: String(total) };
  }

  // ── Lo que avisan los pedidos ──

  /** La ocupación abierta de la mesa, para sumarle un pedido. Si estaba libre, la abre. */
  async sessionForOrder(localId: string, tableId: string): Promise<string> {
    await this.findTable(localId, tableId);
    const open = await this.prisma.db.tableSession.findUnique({
      where: { openTableId: tableId },
      select: { id: true },
    });
    if (open) return open.id;
    try {
      const created = await this.prisma.db.tableSession.create({
        data: { localId, tableId, openTableId: tableId },
        select: { id: true },
      });
      return created.id;
    } catch (error) {
      // Otro la abrió en el mismo instante: se usa esa.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const again = await this.prisma.db.tableSession.findUniqueOrThrow({
          where: { openTableId: tableId },
          select: { id: true },
        });
        return again.id;
      }
      throw error;
    }
  }

  /** Se cargó un pedido para la mesa. */
  async afterOrder(sessionId: string) {
    const status = statusAfterOrder();
    await this.prisma.db.tableSession.updateMany({
      where: { id: sessionId, closedAt: null, status: { not: status } },
      data: { status, statusChangedAt: new Date() },
    });
  }

  /** Cambió un pedido de la mesa en la cocina: si ya les llegó todo, están comiendo. */
  async afterKitchen(sessionId: string) {
    const session = await this.prisma.db.tableSession.findFirst({
      where: { id: sessionId, closedAt: null },
      select: { status: true, orders: { select: { status: true } } },
    });
    if (!session) return;
    const inProgress = session.orders.filter((order) => inProgressForTable(order.status)).length;
    const next = statusAfterKitchen(session.status, inProgress);
    if (!next) return;
    await this.prisma.db.tableSession.updateMany({
      where: { id: sessionId, status: session.status },
      data: { status: next, statusChangedAt: new Date() },
    });
  }

  private async findArea(localId: string, areaId: string) {
    const area = await this.prisma.db.tableArea.findFirst({
      where: { id: areaId, localId },
      select: { id: true, columns: true },
    });
    if (!area) throw new NotFoundException("Sector no encontrado");
    return area;
  }

  private async findTable(localId: string, tableId: string) {
    const table = await this.prisma.db.table.findFirst({
      where: { id: tableId, localId },
      select: { id: true, areaId: true, x: true, y: true },
    });
    if (!table) throw new NotFoundException("Mesa no encontrada");
    return table;
  }

  private async openSession(localId: string, tableId: string) {
    const session = await this.prisma.db.tableSession.findFirst({
      where: { openTableId: tableId, localId },
      select: { id: true, status: true },
    });
    if (!session) throw new ConflictException("La mesa está libre.");
    return session;
  }
}
