import { randomBytes } from "node:crypto";
import { BadRequestException, ConflictException, Injectable } from "@nestjs/common";
import {
  fromCents,
  type OrderStatus,
  pathToColumn,
  quoteOrder,
  type RequestedItem,
} from "@dash/core";
import { type OrderSource, type OrderType, Prisma } from "@dash/db";
import { PrismaService } from "../prisma.service.js";

// Si dos pedidos toman el mismo número a la vez, uno choca con la restricción única y se reintenta.
const NUMBER_ATTEMPTS = 5;

export type NewOrder = {
  localId: string;
  type: OrderType;
  source: OrderSource;
  /** Quién lo crea: el cliente (carta), alguien del local (panel) o el agente. */
  createdBy: { actor: "CUSTOMER" } | { actor: "AI" } | { actor: "USER"; userId: string };
  /** Con teléfono se guarda o actualiza el cliente; sin teléfono (mostrador) queda solo el nombre. */
  customer: { name?: string | null; phone?: string | null };
  address: string | null;
  notes: string | null;
  items: RequestedItem[];
  /** Los pedidos que toma el local entran directo a la cocina, sin pasar por "Pendiente". */
  sendToKitchen?: boolean;
  /** Ocupación de mesa a cuya cuenta se suma (pedidos de salón). */
  tableSessionId?: string | null;
};

/**
 * Crea pedidos, vengan de donde vengan (carta online, panel y el agente). Los precios y el stock
 * salen de la carta con `quoteOrder` del core; nunca de lo que manda quien pide.
 */
@Injectable()
export class OrderCreationService {
  constructor(private readonly prisma: PrismaService) {}

  /** Valida lo pedido contra la carta actual y calcula los precios. Si algo no cierra, 400. */
  async quote(localId: string, items: RequestedItem[]) {
    const productIds = [...new Set(items.map((item) => item.productId))];
    const products = await this.prisma.db.product.findMany({
      where: { localId, id: { in: productIds } },
      select: {
        id: true,
        name: true,
        price: true,
        available: true,
        stock: true,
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
                  orderBy: { position: "asc" },
                  select: { id: true, name: true, available: true, priceDelta: true },
                },
              },
            },
          },
        },
      },
    });
    const quote = quoteOrder(
      products.map(({ optionGroups, price, ...product }) => ({
        ...product,
        price: price.toString(),
        optionGroups: optionGroups.map(({ group }) => ({
          ...group,
          options: group.options.map((option) => ({
            ...option,
            priceDelta: option.priceDelta.toString(),
          })),
        })),
      })),
      items,
    );
    // Se distingue por la presencia de `errors` (y no con `!quote.ok`): así lo entiende también el
    // compilador del build de Vercel.
    if ("errors" in quote) {
      throw new BadRequestException({
        statusCode: 400,
        message: quote.errors.map((error) => error.message).join(" "),
        issues: quote.errors.map((error) => ({
          path: error.item >= 0 ? `items.${error.item}` : "items",
          message: error.message,
        })),
      });
    }
    return { quote, products };
  }

  async create(input: NewOrder) {
    const { quote, products } = await this.quote(input.localId, input.items);

    // Estados por los que pasa al crearse: siempre entra como "Recibido"; si lo toma el local,
    // sigue a "En preparación" y cada paso queda en la historia.
    const path: OrderStatus[] = [
      "RECEIVED",
      ...(input.sendToKitchen
        ? (pathToColumn({ status: "RECEIVED", type: input.type }, "preparing") ?? [])
        : []),
    ];
    const userId = input.createdBy.actor === "USER" ? input.createdBy.userId : null;
    const trackingCode = randomBytes(16).toString("base64url");
    const phone = input.customer.phone || null;
    const name = input.customer.name?.trim() || null;

    for (let attempt = 1; ; attempt++) {
      try {
        return await this.prisma.db.$transaction(async (tx) => {
          // Con stock controlado, se descuenta solo si alcanza: dos clientes no se llevan el último.
          for (const [productId, quantity] of countByProduct(quote.lines)) {
            const product = products.find((candidate) => candidate.id === productId)!;
            if (product.stock === null) continue;
            const { count } = await tx.product.updateMany({
              where: { id: productId, stock: { gte: quantity } },
              data: { stock: { decrement: quantity } },
            });
            if (count === 0) throw new ConflictException(`${product.name} se agotó recién.`);
          }

          const customer = phone
            ? await tx.customer.upsert({
                where: { localId_phone: { localId: input.localId, phone } },
                update: {
                  ...(name ? { name } : {}),
                  ...(input.address ? { address: input.address } : {}),
                },
                create: { localId: input.localId, phone, name, address: input.address },
              })
            : null;
          const last = await tx.order.aggregate({
            where: { localId: input.localId },
            _max: { number: true },
          });
          const at = Date.now();
          return tx.order.create({
            data: {
              localId: input.localId,
              number: (last._max.number ?? 0) + 1,
              customerId: customer?.id ?? null,
              customerName: name ?? customer?.name ?? null,
              type: input.type,
              source: input.source,
              status: path.at(-1)!,
              deliveryAddress: input.type === "DELIVERY" ? input.address : null,
              notes: input.notes,
              total: fromCents(quote.total),
              trackingCode,
              tableSessionId: input.tableSessionId ?? null,
              items: {
                create: quote.lines.map((line) => ({
                  productId: line.productId,
                  productName: line.productName,
                  unitPrice: fromCents(line.unitPrice),
                  quantity: line.quantity,
                  options: line.options,
                  notes: line.notes,
                })),
              },
              events: {
                create: path.map((toStatus, i) => ({
                  fromStatus: i === 0 ? null : path[i - 1]!,
                  toStatus,
                  // Lo crea quien pidió; los pasos siguientes, alguien del local.
                  actor: i === 0 ? input.createdBy.actor : "USER",
                  actorUserId: userId,
                  // Un milisegundo entre pasos, para que la historia quede en orden.
                  createdAt: new Date(at + i),
                })),
              },
            },
            select: { id: true, number: true, trackingCode: true },
          });
        });
      } catch (error) {
        const numberTaken =
          error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
        if (!numberTaken || attempt >= NUMBER_ATTEMPTS) throw error;
      }
    }
  }
}

function countByProduct(lines: { productId: string; quantity: number }[]) {
  const counts = new Map<string, number>();
  for (const line of lines) {
    counts.set(line.productId, (counts.get(line.productId) ?? 0) + line.quantity);
  }
  return counts;
}
