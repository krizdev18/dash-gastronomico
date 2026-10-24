import { randomInt } from "node:crypto";
import { Injectable, NotFoundException } from "@nestjs/common";
import { fromCents, type RequestedItem } from "@dash/core";
import { Prisma } from "@dash/db";
import { OrderCreationService } from "../orders/order-creation.service.js";
import { PrismaService } from "../prisma.service.js";

// Sin los caracteres que se confunden al leerlos o dictarlos (0/O, 1/I/L).
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 5;
// Un código vale por un día: después, el pedido se arma de nuevo.
const VALID_FOR_MS = 24 * 60 * 60 * 1000;

const newCode = () =>
  Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

/** Busca un código en un mensaje: "Quiero hacer este pedido (código K7Q2X)". */
export function findDraftCode(text: string) {
  // Solo en mayúsculas, como lo escribe la carta: así "hola" o "dale" no pasan por códigos.
  return text.match(new RegExp(`\\b[${ALPHABET}]{${CODE_LENGTH}}\\b`, "g")) ?? [];
}

/**
 * Pedidos armados en la carta online para terminarlos por WhatsApp. La carta guarda lo elegido y
 * recibe un código corto; el cliente se lo manda al agente, que carga el pedido tal cual.
 */
@Injectable()
export class CartDraftsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrderCreationService,
  ) {}

  async create(slug: string, items: RequestedItem[]) {
    const local = await this.prisma.db.local.findFirst({
      where: { slug, active: true },
      select: { id: true, name: true, whatsappPhone: true },
    });
    if (!local) throw new NotFoundException("Carta no encontrada");
    // Mismas reglas que un pedido: si algo está agotado o falta una opción, se avisa ahora.
    const { quote } = await this.orders.quote(local.id, items);

    for (let attempt = 1; ; attempt++) {
      try {
        const draft = await this.prisma.db.cartDraft.create({
          data: { localId: local.id, code: newCode(), items: items as Prisma.InputJsonValue },
        });
        return {
          code: draft.code,
          whatsappPhone: local.whatsappPhone,
          total: fromCents(quote.total),
          lines: quote.lines.map((line) => ({
            quantity: line.quantity,
            productName: line.productName,
            options: line.options.map((option) => option.option),
            notes: line.notes,
          })),
        };
      } catch (error) {
        const taken =
          error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
        if (!taken || attempt >= 5) throw error;
      }
    }
  }

  /**
   * El pedido de un código que mandó un cliente por WhatsApp, si es de este local y sigue vigente.
   * Queda asociado al teléfono que lo usó (otro cliente no lo puede cargar).
   */
  async claim(localId: string, code: string, phone: string): Promise<RequestedItem[] | null> {
    const draft = await this.prisma.db.cartDraft.findUnique({
      where: { localId_code: { localId, code } },
    });
    if (!draft || Date.now() - draft.createdAt.getTime() > VALID_FOR_MS) return null;
    if (draft.usedBy && draft.usedBy !== phone) return null;
    if (!draft.usedBy) {
      await this.prisma.db.cartDraft.update({
        where: { id: draft.id },
        data: { usedBy: phone, usedAt: new Date() },
      });
    }
    return draft.items as RequestedItem[];
  }
}
