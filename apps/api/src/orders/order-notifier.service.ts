import { Injectable, Logger } from "@nestjs/common";
import type { OrderStatus, OrderType } from "@dash/core";
import type { Prisma } from "@dash/db";
import { PrismaService } from "../prisma.service.js";

const MESSAGES: Record<OrderStatus, (n: number, type: OrderType) => string | null> = {
  RECEIVED: () => null,
  ACCEPTED: (n) => `👍 Tu pedido #${n} fue aceptado. Enseguida lo empiezan a preparar.`,
  PREPARING: (n) => `👨‍🍳 Tu pedido #${n} está en preparación.`,
  READY: (n, type) =>
    type === "DELIVERY"
      ? `✅ Tu pedido #${n} está listo. Sale en un ratito.`
      : `✅ Tu pedido #${n} está listo. ¡Podés pasar a buscarlo!`,
  ON_THE_WAY: (n) => `🛵 Tu pedido #${n} va en camino.`,
  DELIVERED: (n, type) =>
    type === "DELIVERY"
      ? `🎉 Tu pedido #${n} fue entregado. ¡Que lo disfrutes!`
      : `🎉 Retiraste tu pedido #${n}. ¡Que lo disfrutes!`,
  REJECTED: (n) => `😕 El local no pudo tomar tu pedido #${n}. Si querés, escribinos y lo vemos.`,
  CANCELLED: (n) => `Tu pedido #${n} se canceló. Si no sabés por qué, escribinos.`,
};

/**
 * Le avisa al cliente por el chat cuando su pedido cambia de estado (lo mueve la cocina en la
 * comanda). Por ahora el aviso queda en la conversación, que es lo que muestra el simulador del
 * panel; cuando esté conectado WhatsApp, este es el lugar donde se manda al número real.
 */
@Injectable()
export class OrderNotifierService {
  private readonly logger = new Logger(OrderNotifierService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Nunca falla: si el aviso no sale, el cambio de estado igual vale. */
  async statusChanged(orderId: string) {
    try {
      const order = await this.prisma.db.order.findUnique({
        where: { id: orderId },
        select: {
          localId: true,
          number: true,
          status: true,
          type: true,
          customer: { select: { phone: true } },
        },
      });
      const phone = order?.customer?.phone;
      if (!order || !phone) return;
      const text = MESSAGES[order.status](order.number, order.type);
      if (!text) return;
      // Solo a quien habla con el agente: el que pidió por la carta sin WhatsApp ve el seguimiento.
      const conversation = await this.prisma.db.conversation.findUnique({
        where: { localId_phone: { localId: order.localId, phone } },
      });
      if (!conversation) return;
      const messages = conversation.messages as Prisma.JsonArray;
      await this.prisma.db.conversation.update({
        where: { id: conversation.id },
        data: { messages: [...messages, { role: "assistant", content: text }] },
      });
    } catch (error) {
      this.logger.warn(`No se pudo avisar el cambio del pedido ${orderId}: ${String(error)}`);
    }
  }
}
