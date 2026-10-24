import {
  type CatalogProduct,
  describeHours,
  describeSelectionError,
  matchByName,
  nameScore,
  normalizeText,
  type OpeningHours,
  type OrderStatus,
  openingStatus,
  quoteOrder,
  type RequestedItem,
  validateSelection,
} from "@dash/core";
import type { ToolDefinition } from "./chat-model.js";

// Herramientas del agente. El modelo decide cuál usar; acá se resuelve con los datos reales y las
// reglas del core. Cada una devuelve un texto corto para el modelo: si algo no cierra (falta una
// opción, está agotado, el nombre es ambiguo), le dice qué preguntarle al cliente.

export type AgentProduct = CatalogProduct & { category: string; description: string | null };

export type AgentLocal = {
  id: string;
  slug: string;
  name: string;
  timezone: string;
  orderTypes: string[];
  openingHours: OpeningHours[];
  settings: {
    name?: string;
    tone?: string;
    address?: string;
    deliveryInfo?: string;
    closedMessage?: string;
  };
  instagram?: string;
};

/** Lo que el agente recuerda entre mensajes, además de la conversación. */
export type AgentState = {
  /** El pedido que se está armando. */
  items: RequestedItem[];
  /** Producto a medio elegir: lo que ya se sabe (cantidad, opciones) mientras falta alguna opción. */
  pending: RequestedItem | null;
  /** El resumen que se le mostró al cliente para que confirme, y en qué mensaje suyo. */
  confirmation: {
    key: string;
    turn: number;
    /** Con qué datos se pidió confirmar: si el cliente dice "sí", se confirma con estos. */
    args: { tipo: string; nombre: string; direccion: string };
  } | null;
  /** Cuántos mensajes mandó el cliente (no se recorta como el historial). */
  turns: number;
};

export const emptyState = (): AgentState => ({
  items: [],
  pending: null,
  confirmation: null,
  turns: 0,
});

/** Estado guardado en la conversación (las primeras guardaban solo la lista de ítems). */
export function readState(value: unknown): AgentState {
  if (Array.isArray(value)) return { ...emptyState(), items: value as RequestedItem[] };
  if (value && typeof value === "object") {
    return { ...emptyState(), ...(value as Partial<AgentState>) };
  }
  return emptyState();
}

export type AgentContext = {
  local: AgentLocal;
  products: AgentProduct[];
  phone: string;
  /** Las herramientas lo modifican; el servicio lo guarda al final. */
  state: AgentState;
  /** Cuántos mensajes mandó el cliente en esta conversación, contando el actual. */
  turn: number;
  cartaUrl: string;
  trackingUrl: (code: string) => string;
  createOrder: (input: {
    type: "DELIVERY" | "TAKEAWAY";
    name: string;
    address: string | null;
    notes: string | null;
    items: RequestedItem[];
  }) => Promise<{ number: number; trackingCode: string | null }>;
  recentOrders: () => Promise<{ number: number; status: OrderStatus; createdAt: Date }[]>;
  /** Lo que el cliente tiene que ver sí o sí (el resumen, el link): el servicio lo suma a la respuesta. */
  forCustomer: string[];
  /** Este mensaje lleva el resumen para confirmar: va solo, sin lo que dijo el modelo (que a veces
   * se adelanta y dice "¡confirmado!" justo antes de que se pregunte si confirma). */
  onlySystemText: boolean;
  /** Se creó el pedido en este mensaje (para detectar un "¡confirmado!" que no fue). */
  orderCreated: boolean;
  /** El pedido que el cliente armó en la carta, por su código (null si no existe o venció). */
  claimDraft: (code: string) => Promise<RequestedItem[] | null>;
};

const money = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
// Con espacio común: el formato argentino usa uno duro entre "$" y el número.
const pesos = (cents: number) => money.format(cents / 100).replace(/\s/g, " ");

const STATUS_TEXT: Record<OrderStatus, string> = {
  RECEIVED: "recibido, esperando que el local lo acepte",
  ACCEPTED: "aceptado",
  PREPARING: "en preparación",
  READY: "listo",
  ON_THE_WAY: "en camino",
  DELIVERED: "entregado",
  REJECTED: "rechazado por el local",
  CANCELLED: "cancelado",
};

export const AGENT_TOOLS: ToolDefinition[] = [
  {
    name: "cargar_pedido_de_la_carta",
    description:
      "Carga el pedido que el cliente armó en la carta online, con el código de 5 letras que te mandó (por ejemplo K7Q2X).",
    parameters: {
      type: "object",
      properties: { codigo: { type: "string" } },
      required: ["codigo"],
    },
  },
  {
    name: "ver_carta",
    description:
      "Lista los productos disponibles con su precio, por categoría. Usala para recomendar o cuando no sabés si algo está en la carta.",
    parameters: {
      type: "object",
      properties: {
        categoria: { type: "string", description: "Opcional: solo una categoría." },
      },
    },
  },
  {
    name: "ver_producto",
    description: "Detalle de un producto: descripción, precio y las opciones que hay que elegir.",
    parameters: {
      type: "object",
      properties: { producto: { type: "string" } },
      required: ["producto"],
    },
  },
  {
    name: "agregar_al_pedido",
    description:
      "Suma un producto al pedido, con las opciones que eligió el cliente (tamaño, leche, gustos…). Si falta elegir algo, te dice qué preguntar.",
    parameters: {
      type: "object",
      properties: {
        producto: { type: "string" },
        cantidad: { type: "integer", minimum: 1 },
        opciones: { type: "array", items: { type: "string" } },
        nota: { type: "string", description: "Aclaración para la cocina, si la hay." },
      },
      required: ["producto"],
    },
  },
  {
    name: "quitar_del_pedido",
    description: "Saca un producto del pedido.",
    parameters: {
      type: "object",
      properties: { producto: { type: "string" } },
      required: ["producto"],
    },
  },
  {
    name: "ver_pedido",
    description: "Muestra lo que lleva el pedido y el total.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "confirmar_pedido",
    description:
      "Manda el pedido al local. Usala solo cuando el cliente confirmó el resumen y ya sabés si es envío o retiro, su nombre y (si es envío) la dirección.",
    parameters: {
      type: "object",
      properties: {
        tipo: { type: "string", enum: ["envio", "retiro"] },
        nombre: { type: "string" },
        direccion: {
          type: "string",
          description: "Con piso, depto y lo que haga falta para encontrarla.",
        },
      },
      required: ["tipo", "nombre"],
    },
  },
  {
    name: "estado_de_mis_pedidos",
    description: "En qué estado están los últimos pedidos de este cliente.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "info_del_local",
    description: "Dirección, horarios, si está abierto ahora, envíos y el link de la carta online.",
    parameters: { type: "object", properties: {} },
  },
];

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

/** Ejecuta la herramienta que pidió el modelo. Nunca tira: los problemas vuelven como texto. */
export async function runTool(
  ctx: AgentContext,
  name: string,
  args: Record<string, unknown>,
): Promise<string> {
  try {
    switch (name) {
      case "ver_carta":
        return showMenu(ctx, text(args.categoria));
      case "ver_producto":
        return withProduct(ctx, text(args.producto), describeProduct);
      case "agregar_al_pedido":
        return addToOrder(ctx, args);
      case "quitar_del_pedido":
        return removeFromOrder(ctx, text(args.producto));
      case "ver_pedido":
        return describeDraft(ctx);
      case "confirmar_pedido":
        return await confirmOrder(ctx, args);
      case "estado_de_mis_pedidos":
        return await orderStatus(ctx);
      case "cargar_pedido_de_la_carta":
        return await loadDraft(ctx, text(args.codigo).toUpperCase());
      case "info_del_local":
        return localInfo(ctx);
      default:
        return `No existe la herramienta "${name}".`;
    }
  } catch (error) {
    return `Error: ${error instanceof Error ? error.message : String(error)}`;
  }
}

function available(ctx: AgentContext) {
  return ctx.products.filter((product) => product.available && product.stock !== 0);
}

function showMenu(ctx: AgentContext, category: string) {
  const products = available(ctx);
  const categories = [...new Set(products.map((product) => product.category))];
  let chosen = categories;
  if (category) {
    const match = matchByName(
      categories.map((name) => ({ name })),
      category,
    );
    if (match.status === "found") chosen = [match.item.name];
  }
  return chosen
    .map(
      (name) =>
        `## ${name}\n` +
        products
          .filter((product) => product.category === name)
          .map(
            (product) =>
              `- ${product.name}: ${pesos(Math.round(Number(product.price) * 100))}` +
              (product.optionGroups.some((group) => group.minSelect > 0) ? " (con opciones)" : ""),
          )
          .join("\n"),
    )
    .join("\n");
}

function withProduct(
  ctx: AgentContext,
  query: string,
  then: (product: AgentProduct) => string,
): string {
  const match = matchByName(ctx.products, query);
  if (match.status === "none") {
    return `No hay "${query}" en la carta. Ofrecé ver la carta (ver_carta).`;
  }
  if (match.status === "ambiguous") {
    return `Hay varios parecidos a "${query}": ${match.candidates.map((p) => p.name).join(", ")}. Preguntale al cliente cuál quiere.`;
  }
  const product = match.item;
  if (!product.available || product.stock === 0) return `${product.name} está agotado ahora.`;
  return then(product);
}

function describeProduct(product: AgentProduct) {
  const groups = product.optionGroups.map((group) => {
    const rule =
      group.minSelect === 0
        ? `opcional, hasta ${group.maxSelect}`
        : group.minSelect === group.maxSelect
          ? `elegir ${group.minSelect}`
          : `elegir de ${group.minSelect} a ${group.maxSelect}`;
    const options = group.options
      .filter((option) => option.available)
      .map((option) => {
        const delta = Math.round(Number(option.priceDelta) * 100);
        return delta
          ? `${option.name} (${delta > 0 ? "+" : "−"}${pesos(Math.abs(delta))})`
          : option.name;
      });
    return `- ${group.name} (${rule}): ${options.join(", ")}`;
  });
  return [
    `${product.name}: ${pesos(Math.round(Number(product.price) * 100))}`,
    product.description,
    groups.length ? `Opciones:\n${groups.join("\n")}` : "Sin opciones.",
  ]
    .filter(Boolean)
    .join("\n");
}

function addToOrder(ctx: AgentContext, args: Record<string, unknown>) {
  const saidQuantity = Number.isInteger(args.cantidad) ? Number(args.cantidad) : null;
  const wanted = Array.isArray(args.opciones) ? args.opciones.map(text).filter(Boolean) : [];
  let notes = text(args.nota) || undefined;
  // "medialuna" con nota "de manteca": si el nombre solo es ambiguo, se prueba con la nota.
  let query = text(args.producto);
  if (notes && matchByName(ctx.products, query).status === "ambiguous") {
    const combined = `${query} ${notes}`;
    if (matchByName(ctx.products, combined).status === "found") {
      query = combined;
      notes = undefined;
    }
  }

  return withProduct(ctx, query, (product) => {
    const options = product.optionGroups.flatMap((group) => group.options);
    // Los modelos chicos a veces ponen una opción en la nota ("leche de avena") o repiten ahí el
    // nombre del producto: se corrige acá en vez de confiar en que no pase.
    if (notes) {
      if (nameScore(notes, product.name) >= 0.6) {
        notes = undefined;
      } else if (matchByName(options, notes).status === "found") {
        wanted.push(notes);
        notes = undefined;
      }
    }

    // Cada opción que dijo el cliente, contra las opciones de este producto.
    const optionIds: string[] = [];
    for (const query of wanted) {
      const match = matchByName(options, query);
      if (match.status === "found") {
        optionIds.push(match.item.id);
      } else if (match.status === "ambiguous") {
        return `"${query}" puede ser ${match.candidates.map((o) => o.name).join(" o ")}. Preguntale al cliente.`;
      } else {
        return `${product.name} no tiene la opción "${query}".\n${describeProduct(product)}`;
      }
    }
    // Si este producto estaba a medio elegir, se suma lo que ya se sabía: el cliente dijo
    // "2 lattes con avena" y ahora contesta "grandes". Lo nuevo manda dentro de su grupo.
    const pending = ctx.state.pending?.productId === product.id ? ctx.state.pending : null;
    let quantity = saidQuantity ?? 1;
    if (pending) {
      const groupOf = (optionId: string) =>
        product.optionGroups.find((group) => group.options.some((o) => o.id === optionId))?.id;
      const answered = new Set(optionIds.map(groupOf));
      for (const optionId of pending.optionIds) {
        if (!answered.has(groupOf(optionId))) optionIds.push(optionId);
      }
      quantity = saidQuantity ?? pending.quantity;
      notes ??= pending.notes ?? undefined;
    }

    const errors = validateSelection(product.optionGroups, optionIds);
    if (errors.length > 0) {
      ctx.state.pending = { productId: product.id, quantity, optionIds, notes };
      const chosen = options.filter((option) => optionIds.includes(option.id)).map((o) => o.name);
      return [
        `Todavía falta elegir para ${quantity}× ${product.name}${chosen.length ? ` (ya eligió: ${chosen.join(", ")})` : ""}.`,
        errors.map(describeSelectionError).join(" "),
        "Preguntale al cliente. Cuando conteste, llamá de nuevo a agregar_al_pedido con lo que eligió.",
      ].join(" ");
    }

    const line: RequestedItem = { productId: product.id, quantity, optionIds, notes };
    const key = (item: RequestedItem) =>
      `${item.productId}|${[...item.optionIds].sort().join(",")}|${item.notes ?? ""}`;
    const items = ctx.state.items;
    const same = items.find((item) => key(item) === key(line));
    const next = same
      ? items.map((item) =>
          item === same ? { ...item, quantity: item.quantity + quantity } : item,
        )
      : [...items, line];
    // Precio y stock con la misma regla que la carta online.
    const quote = quoteOrder(ctx.products, next);
    if ("errors" in quote) return quote.errors.map((error) => error.message).join(" ");
    ctx.state.items = next;
    ctx.state.pending = null;
    // El pedido cambió: si había un resumen para confirmar, ya no vale.
    ctx.state.confirmation = null;
    return `Listo, sumado.\n${describeDraft(ctx)}`;
  });
}

function removeFromOrder(ctx: AgentContext, query: string) {
  const inDraft = ctx.products.filter((product) =>
    ctx.state.items.some((item) => item.productId === product.id),
  );
  const match = matchByName(inDraft, query);
  if (match.status !== "found") return `No hay "${query}" en el pedido.\n${describeDraft(ctx)}`;
  ctx.state.items = ctx.state.items.filter((item) => item.productId !== match.item.id);
  ctx.state.confirmation = null;
  return `Saqué ${match.item.name}.\n${describeDraft(ctx)}`;
}

/** El pedido real, tal como está: el servicio lo muestra cuando el modelo dice que agregó algo. */
export function describeDraft(ctx: AgentContext) {
  const pending = ctx.state.pending
    ? ctx.products.find((product) => product.id === ctx.state.pending!.productId)
    : undefined;
  const warning = pending
    ? `\nOjo: ${pending.name} todavía NO está en el pedido porque falta elegir una opción.`
    : "";
  if (ctx.state.items.length === 0) return `El pedido está vacío.${warning}`;
  const quote = quoteOrder(ctx.products, ctx.state.items);
  if ("errors" in quote) return quote.errors.map((error) => error.message).join(" ");
  const lines = quote.lines.map(
    (line) =>
      `- ${line.quantity}× ${line.productName}` +
      (line.options.length ? ` (${line.options.map((option) => option.option).join(", ")})` : "") +
      (line.notes ? ` — "${line.notes}"` : "") +
      `: ${pesos(line.lineTotal)}`,
  );
  return `Pedido:\n${lines.join("\n")}\nTotal: ${pesos(quote.total)}${warning}`;
}

/**
 * Confirmar es en dos pasos, y eso lo controla el código, no el modelo: la primera vez devuelve el
 * resumen real para mostrarle al cliente; recién si el cliente contesta y el pedido no cambió, se
 * manda a la cocina. Así, si al modelo se le escapó algo, el cliente lo ve antes.
 */
async function confirmOrder(ctx: AgentContext, args: Record<string, unknown>) {
  if (ctx.state.items.length === 0) return "No se puede confirmar: el pedido está vacío.";
  const type = text(args.tipo) === "envio" ? "DELIVERY" : "TAKEAWAY";
  if (!ctx.local.orderTypes.includes(type)) {
    return type === "DELIVERY"
      ? "Este local no hace envíos."
      : "Este local no toma pedidos para retirar.";
  }
  const name = text(args.nombre);
  if (!name) return "Falta el nombre del cliente: preguntáselo.";
  const address = text(args.direccion);
  if (type === "DELIVERY" && address.length < 4)
    return "Falta la dirección de entrega: preguntásela.";

  // Sin nota general: los modelos chicos la llenaban con resúmenes o el total, que le llegaban a la
  // cocina. Las aclaraciones van en cada producto, y las de la entrega, con la dirección.
  const notes = null;

  const key = JSON.stringify([
    ctx.state.items,
    type,
    name,
    type === "DELIVERY" ? address : "",
    notes,
  ]);
  const shown = ctx.state.confirmation;
  if (!shown || shown.key !== key || shown.turn >= ctx.turn) {
    ctx.state.confirmation = {
      key,
      turn: ctx.turn,
      args: { tipo: type === "DELIVERY" ? "envio" : "retiro", nombre: name, direccion: address },
    };
    ctx.onlySystemText = true;
    // El resumen lo ve el cliente sí o sí: lo agrega el sistema a la respuesta, no el modelo.
    ctx.forCustomer.push(
      [
        `🧾 ${describeDraft(ctx)}`,
        type === "DELIVERY"
          ? `Envío a ${address}, a nombre de ${name}.`
          : `Para retirar, a nombre de ${name}.`,
        notes ? `Nota: ${notes}` : "",
        "¿Lo confirmás? Respondé *sí* y lo mandamos a la cocina.",
      ]
        .filter(Boolean)
        .join("\n"),
    );
    return "Todavía no se mandó. El sistema ya le mostró al cliente el resumen y le preguntó si confirma: no lo repitas, solo decí algo corto. Si en su próximo mensaje dice que sí, llamá de nuevo a confirmar_pedido con los mismos datos.";
  }

  const order = await ctx.createOrder({
    type,
    name,
    address: type === "DELIVERY" ? address : null,
    notes,
    items: ctx.state.items,
  });
  ctx.state.items = [];
  ctx.state.pending = null;
  ctx.state.confirmation = null;
  ctx.orderCreated = true;
  ctx.forCustomer.push(
    [
      `✅ Pedido #${order.number} confirmado.`,
      order.trackingCode ? `Seguilo en vivo acá: ${ctx.trackingUrl(order.trackingCode)}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
  );
  return `Pedido #${order.number} confirmado y enviado al local. Recién entra a la cocina: no digas que está listo. El sistema ya le pasó al cliente el número y el link para seguirlo: no los repitas, solo agradecé corto.`;
}

async function orderStatus(ctx: AgentContext) {
  const orders = await ctx.recentOrders();
  if (orders.length === 0) return "Este cliente no tiene pedidos recientes.";
  return orders.map((order) => `#${order.number}: ${STATUS_TEXT[order.status]}`).join("\n");
}

function localInfo(ctx: AgentContext) {
  const { local } = ctx;
  const status = openingStatus(local.openingHours, local.timezone);
  return [
    local.settings.address && `Dirección: ${local.settings.address}`,
    local.openingHours.length && `Horarios: ${describeHours(local.openingHours)}`,
    status && `Ahora: ${status.text}`,
    local.settings.deliveryInfo && `Envíos y retiro: ${local.settings.deliveryInfo}`,
    `Carta online para pedir: ${ctx.cartaUrl}`,
    local.instagram && `Instagram: ${local.instagram}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** El pedido armado en la carta pasa a ser el pedido de esta conversación, tal cual. */
export async function loadDraft(ctx: AgentContext, code: string) {
  const items = await ctx.claimDraft(code);
  if (!items) {
    return `No encontré un pedido con el código ${code} (o ya venció). Pedile al cliente que lo arme de nuevo en la carta: ${ctx.cartaUrl}`;
  }
  ctx.state.items = items;
  ctx.state.pending = null;
  ctx.state.confirmation = null;
  return [
    `Listo, cargué el pedido que armó en la carta (código ${code}):`,
    describeDraft(ctx),
    "No hace falta volver a preguntar qué quiere: preguntale si es envío o retiro, su nombre y, si es envío, la dirección. Después usá confirmar_pedido.",
  ].join("\n");
}

// "sí", "dale", "ok", "confirmo"… (sin acentos ni mayúsculas, ver normalizeText).
const YES =
  /^(si+|dale|ok|okay|oka|listo|perfecto|confirmo|confirmalo|confirmado|de una|va|vamos|correcto|joya|genial|buenisimo|claro)\b/;

/** Una respuesta corta que dice que sí (y no "sí, pero sin la medialuna"). */
export function isAffirmative(text: string) {
  const normalized = normalizeText(text);
  return (
    normalized.length <= 40 && YES.test(normalized) && !/\b(no|pero|sin|cambia)\b/.test(normalized)
  );
}
