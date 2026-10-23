import { randomBytes } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { fromCents, quoteOrder } from "@dash/core";
import { Prisma } from "@dash/db";
import { PrismaService } from "../prisma.service.js";
import type { PublicOrderInput } from "./public-orders.schemas.js";

// Si dos pedidos toman el mismo número a la vez, uno choca con la restricción única y se reintenta.
const NUMBER_ATTEMPTS = 5;

/** Pedidos que hace el cliente desde la carta online (sin login) y su seguimiento. */
@Injectable()
export class PublicOrdersService {
  constructor(private readonly prisma: PrismaService) {}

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

    // La carta tal como está ahora: precios, opciones y stock salen de acá, nunca del cliente.
    const productIds = [...new Set(input.items.map((item) => item.productId))];
    const products = await this.prisma.db.product.findMany({
      where: { localId: local.id, id: { in: productIds } },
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
      input.items,
    );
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

    const trackingCode = randomBytes(16).toString("base64url");
    const address = input.type === "DELIVERY" ? input.address! : null;

    for (let attempt = 1; ; attempt++) {
      try {
        const order = await this.prisma.db.$transaction(async (tx) => {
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

          const customer = await tx.customer.upsert({
            where: { localId_phone: { localId: local.id, phone: input.customer.phone } },
            update: { name: input.customer.name, ...(address ? { address } : {}) },
            create: {
              localId: local.id,
              phone: input.customer.phone,
              name: input.customer.name,
              address,
            },
          });
          const last = await tx.order.aggregate({
            where: { localId: local.id },
            _max: { number: true },
          });
          return tx.order.create({
            data: {
              localId: local.id,
              number: (last._max.number ?? 0) + 1,
              customerId: customer.id,
              type: input.type,
              source: "MENU",
              status: "RECEIVED",
              deliveryAddress: address,
              notes: input.notes ?? null,
              total: fromCents(quote.total),
              trackingCode,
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
              events: { create: { toStatus: "RECEIVED", actor: "CUSTOMER" } },
            },
            select: { number: true, trackingCode: true },
          });
        });
        return order;
      } catch (error) {
        const numberTaken =
          error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
        if (!numberTaken || attempt >= NUMBER_ATTEMPTS) throw error;
      }
    }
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
        customer: { select: { name: true } },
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
    const { customer, ...rest } = order;
    return { ...rest, customerName: customer?.name ?? null };
  }
}

function countByProduct(lines: { productId: string; quantity: number }[]) {
  const counts = new Map<string, number>();
  for (const line of lines) {
    counts.set(line.productId, (counts.get(line.productId) ?? 0) + line.quantity);
  }
  return counts;
}
