import { Inject, Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { localClock, openingStatus } from "@dash/core";
import type { Prisma } from "@dash/db";
import { CartDraftsService, findDraftCode } from "../menu/cart-drafts.service.js";
import { OrderCreationService } from "../orders/order-creation.service.js";
import { PrismaService } from "../prisma.service.js";
import {
  AGENT_TOOLS,
  type AgentContext,
  type AgentLocal,
  type AgentState,
  describeDraft,
  isAffirmative,
  loadDraft,
  readState,
  runTool,
} from "./agent-tools.js";
import {
  CHAT_MODEL,
  type ChatMessage,
  type ChatModel,
  ChatModelUnavailableError,
} from "./chat-model.js";

// Cuántas vueltas de herramientas puede dar el modelo para una respuesta (agregar, ver el pedido,
// confirmar…). Si se pasa, algo anda mal: mejor cortar que quedar en un bucle.
const MAX_STEPS = 6;
// Mensajes que se guardan de cada conversación (los de herramientas cuentan).
const HISTORY = 30;
// "agrego", "te sumé", "anoto"…
const CLAIMS_ADDING = /\b(agreg|sum[eéoa]|anot)/i;
// "confirmado", "confirmada"…
const CLAIMS_CONFIRMED = /confirmad/i;

/**
 * El agente de WhatsApp: recibe un mensaje del cliente y devuelve la respuesta. Hoy lo usa el
 * simulador del panel; cuando haya cuenta de WhatsApp Business, el webhook llama a `reply` igual.
 */
@Injectable()
export class AgentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrderCreationService,
    private readonly drafts: CartDraftsService,
    private readonly config: ConfigService,
    @Inject(CHAT_MODEL) private readonly model: ChatModel,
  ) {}

  async reply(localId: string, phone: string, text: string) {
    const local = await this.loadLocal(localId);
    const conversation = await this.prisma.db.conversation.upsert({
      where: { localId_phone: { localId, phone } },
      update: {},
      create: { localId, phone },
    });
    const history = conversation.messages as ChatMessage[];
    const state = readState(conversation.draft);
    // Un mensaje más del cliente: la confirmación en dos pasos lo usa.
    state.turns += 1;
    const ctx = await this.context(local, phone, state, state.turns);

    const turn: ChatMessage[] = [{ role: "user", content: text }];
    // Si trae el código de un pedido armado en la carta, se carga ya, sin depender de que el modelo
    // use la herramienta: el modelo arranca sabiendo qué pidió.
    for (const code of findDraftCode(text).slice(0, 3)) {
      if (!(await ctx.claimDraft(code))) continue;
      turn.push(
        {
          role: "assistant",
          content: "",
          toolCalls: [{ name: "cargar_pedido_de_la_carta", arguments: { codigo: code } }],
        },
        {
          role: "tool",
          toolName: "cargar_pedido_de_la_carta",
          content: await loadDraft(ctx, code),
        },
      );
      break;
    }
    // "Sí" a un resumen que se mostró antes: lo confirma el código, no el modelo (que a veces
    // contesta "¡confirmado!" sin haber usado la herramienta).
    const awaiting = ctx.state.confirmation;
    if (awaiting && awaiting.turn < ctx.turn && isAffirmative(text)) {
      turn.push(
        {
          role: "assistant",
          content: "",
          toolCalls: [{ name: "confirmar_pedido", arguments: awaiting.args }],
        },
        {
          role: "tool",
          toolName: "confirmar_pedido",
          content: await runTool(ctx, "confirmar_pedido", awaiting.args),
        },
      );
    }
    let answer = "";
    try {
      for (let step = 0; step < MAX_STEPS; step++) {
        const reply = await this.model.chat(
          [
            { role: "system", content: this.instructions(local, ctx.cartaUrl) },
            ...history,
            ...turn,
          ],
          AGENT_TOOLS,
        );
        turn.push({ role: "assistant", content: reply.content, toolCalls: reply.toolCalls });
        if (reply.toolCalls.length === 0) {
          answer = forWhatsApp(reply.content);
          break;
        }
        for (const call of reply.toolCalls) {
          turn.push({
            role: "tool",
            toolName: call.name,
            content: await runTool(ctx, call.name, call.arguments),
          });
        }
      }
    } catch (error) {
      if (error instanceof ChatModelUnavailableError) {
        throw new ServiceUnavailableException(
          "El agente no está disponible: el modelo de IA no responde. Revisá que Ollama esté prendido (o la clave, si es el de la nube).",
        );
      }
      throw error;
    }
    if (!answer && ctx.forCustomer.length === 0) answer = "Perdón, me trabé. ¿Me lo repetís?";
    // Los modelos chicos a veces dicen "te agrego…" sin haber usado la herramienta: si habla de
    // sumar algo, abajo va el pedido real, así el cliente ve enseguida si falta algo.
    if (ctx.forCustomer.length === 0 && CLAIMS_ADDING.test(answer)) {
      ctx.forCustomer.push(`🧾 ${describeDraft(ctx).replace(/^Pedido:/, "Tu pedido por ahora:")}`);
    }
    // Y si dice "confirmado" sin que se haya creado el pedido, se aclara: lo peor es que el cliente
    // espere un pedido que nunca llegó a la cocina.
    if (
      !ctx.orderCreated &&
      !ctx.onlySystemText &&
      ctx.state.items.length > 0 &&
      CLAIMS_CONFIRMED.test(answer)
    ) {
      ctx.forCustomer.push(
        ctx.state.confirmation
          ? "⚠️ Ojo: tu pedido todavía no se mandó a la cocina. Respondé *sí* para confirmarlo."
          : "⚠️ Ojo: tu pedido todavía no se mandó a la cocina. Decime si es envío o retiro y a nombre de quién.",
      );
    }
    // Lo que el cliente tiene que ver sí o sí (resumen para confirmar, link de seguimiento) va
    // abajo de lo que dijo el modelo; y así queda en el historial, para que el modelo sepa que se mostró.
    // Con el resumen para confirmar, va solo: el modelo a veces se adelanta y dice "¡confirmado!".
    // Sin repetir: si el modelo llamó dos veces a la misma herramienta, el aviso va una sola vez.
    const notices = [...new Set(ctx.forCustomer)];
    answer = [ctx.onlySystemText ? "" : answer, ...notices].filter(Boolean).join("\n\n");
    const last = turn.at(-1);
    if (last?.role === "assistant") last.content = answer;
    else turn.push({ role: "assistant", content: answer });

    await this.prisma.db.conversation.update({
      where: { id: conversation.id },
      data: {
        messages: trimHistory([...history, ...turn]) as Prisma.InputJsonValue,
        draft: ctx.state as Prisma.InputJsonValue,
      },
    });
    return { reply: answer, draft: ctx.state.items.length };
  }

  /** Lo que ve el simulador: solo lo que se dijeron cliente y agente. */
  async conversation(localId: string, phone: string) {
    const conversation = await this.prisma.db.conversation.findUnique({
      where: { localId_phone: { localId, phone } },
    });
    const messages = (conversation?.messages as ChatMessage[] | undefined) ?? [];
    return {
      messages: messages
        .filter((m) => (m.role === "user" || m.role === "assistant") && m.content)
        .map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
    };
  }

  async reset(localId: string, phone: string) {
    await this.prisma.db.conversation.deleteMany({ where: { localId, phone } });
  }

  /** Instrucciones del agente: la personalidad del local, las reglas y los datos de este momento. */
  private instructions(local: AgentLocal, cartaUrl: string) {
    const status = openingStatus(local.openingHours, local.timezone);
    const now = localClock(local.timezone);
    const name = local.settings.name ?? local.name;
    return [
      `Sos ${name}, quien atiende el WhatsApp de ${local.name}. Tono: ${local.settings.tone ?? "cálido y breve"}.`,
      "Escribí en español rioplatense (voseo), corto, como en WhatsApp: una a tres oraciones. Sin listas largas salvo para un resumen de pedido.",
      `Ahora es ${now.dayName} ${now.time}. ${status ? `El local está: ${status.text}.` : ""}`,
      status && !status.open && local.settings.closedMessage
        ? `Si está cerrado, avisalo así: "${local.settings.closedMessage}"`
        : "",
      "Reglas:",
      "- Nunca inventes productos, precios, horarios, direcciones ni promociones: usá las herramientas.",
      "- Para sumar algo al pedido usá agregar_al_pedido. Si te dice que falta elegir una opción, preguntale al cliente mostrándole las opciones.",
      "- Para cerrar el pedido necesitás: ¿envío o retiro?, su nombre y, si es envío, la dirección. Con eso, llamá a confirmar_pedido.",
      `- Si te piden la carta, o quieren pedir y no saben bien qué, mandá el link de la carta online (no la escribas entera): ${cartaUrl} . Ahí arman el pedido y te lo mandan con un código.`,
      "- Si el cliente te manda un pedido con código de la carta, ya está cargado: no preguntes qué quiere, preguntá solo envío o retiro, nombre y (si es envío) dirección.",
      "- Las opciones (tamaño, leche, gustos, extras) van en 'opciones' de agregar_al_pedido, no en la nota.",
      "- No agregues opciones que el cliente no dijo: si falta elegir algo, preguntale. Y si contesta una pregunta sobre algo que ya está en el pedido, no lo vuelvas a agregar.",
      "- El resumen del pedido NO lo escribas vos: llamá a confirmar_pedido y el sistema le muestra al cliente el resumen real y le pregunta si confirma. Cuando diga que sí, el sistema lo confirma solo.",
      "- Si no sabés algo o piden algo que no podés hacer, decilo y ofrecé que los atienda alguien del local.",
      "- No uses Markdown: nada de [texto](link), negritas con asteriscos ni títulos. Los links van pegados tal cual.",
    ]
      .filter(Boolean)
      .join("\n");
  }

  private async loadLocal(localId: string): Promise<AgentLocal> {
    const local = await this.prisma.db.local.findUnique({
      where: { id: localId },
      select: {
        id: true,
        slug: true,
        name: true,
        timezone: true,
        orderTypes: true,
        agentSettings: true,
        branding: true,
        openingHours: { select: { dayOfWeek: true, opensAt: true, closesAt: true } },
      },
    });
    if (!local) throw new NotFoundException("Local no encontrado");
    const branding = (local.branding ?? {}) as { instagram?: string };
    return {
      ...local,
      settings: (local.agentSettings ?? {}) as AgentLocal["settings"],
      instagram: branding.instagram,
    };
  }

  private async context(local: AgentLocal, phone: string, state: AgentState, turn: number) {
    const products = await this.prisma.db.product.findMany({
      where: { localId: local.id },
      orderBy: [{ category: { position: "asc" } }, { position: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        description: true,
        price: true,
        available: true,
        stock: true,
        category: { select: { name: true } },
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
    const webUrl = this.config.get<string>("WEB_URL") ?? "http://localhost:3000";
    const ctx: AgentContext = {
      local,
      phone,
      state,
      turn,
      forCustomer: [],
      onlySystemText: false,
      orderCreated: false,
      claimDraft: (code) => this.drafts.claim(local.id, code, phone),
      // ?wa=1: la carta sabe que viene de WhatsApp y ofrece mandar el pedido por acá.
      cartaUrl: `${webUrl}/carta/${local.slug}?wa=1`,
      trackingUrl: (code) => `${webUrl}/carta/${local.slug}/pedido/${code}`,
      products: products.map(({ category, optionGroups, price, ...product }) => ({
        ...product,
        price: price.toString(),
        category: category?.name ?? "Otros",
        optionGroups: optionGroups.map(({ group }) => ({
          ...group,
          options: group.options.map((option) => ({
            ...option,
            priceDelta: option.priceDelta.toString(),
          })),
        })),
      })),
      createOrder: (input) =>
        this.orders.create({
          localId: local.id,
          type: input.type,
          source: "WHATSAPP",
          createdBy: { actor: "AI" },
          customer: { name: input.name, phone },
          address: input.address,
          notes: input.notes,
          items: input.items,
        }),
      recentOrders: () =>
        this.prisma.db.order.findMany({
          where: { localId: local.id, customer: { phone } },
          orderBy: { createdAt: "desc" },
          take: 3,
          select: { number: true, status: true, createdAt: true },
        }),
    };
    return ctx;
  }
}

/** Se quedan los últimos mensajes, empezando siempre por uno del cliente (no a mitad de una herramienta). */
function trimHistory(messages: ChatMessage[]) {
  if (messages.length <= HISTORY) return messages;
  const recent = messages.slice(-HISTORY);
  const start = recent.findIndex((message) => message.role === "user");
  return start === -1 ? [] : recent.slice(start);
}

/** WhatsApp no muestra Markdown: los links van pelados y sin asteriscos ni títulos. */
function forWhatsApp(text: string) {
  return text
    .replace(/\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/g, "$2")
    .replace(/\*\*([^*]+)\*\*/g, "*$1*")
    .replace(/^#{1,6}\s+/gm, "")
    .trim();
}
