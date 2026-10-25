"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type ApiError, apiFetch } from "@/lib/api";
import { normalizePhone } from "@/lib/carta";
import { parseMoney } from "@/lib/menu-format";
import type { BoardColumn, CustomerMatch } from "@/lib/types";

// Acciones del panel. Cada una llama a la API, que valida los datos y aísla cada local.
// Todavía no hay login: cuando lo haya, cada acción tiene que verificar la sesión antes de llamar a la API.
//
// Las acciones que se repiten por fila (un botón por producto u opción) reciben los ids como campos
// ocultos del formulario, en vez de con `.bind`: Next cifra los argumentos de cada acción atada, y con
// decenas de filas eso agregaba más de un segundo a cada carga de la carta.

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  /** Lo que se envió, para no vaciar el formulario cuando hay un error. */
  values?: Record<string, string[]>;
} | null;

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "").trim();
const optionalText = (formData: FormData, key: string) => text(formData, key) || null;
/** Id que llega en un campo oculto; se codifica porque va dentro de la URL de la API. */
const idFrom = (formData: FormData, key: string) => encodeURIComponent(text(formData, key));
const optionalInt = (formData: FormData, key: string) => {
  const value = text(formData, key);
  return value === "" ? null : Number(value);
};

function valuesOf(formData: FormData): Record<string, string[]> {
  const values: Record<string, string[]> = {};
  for (const [key, value] of formData) {
    if (typeof value === "string" && !key.startsWith("$")) (values[key] ??= []).push(value);
  }
  return values;
}

function failure(error: ApiError, formData: FormData): FormState {
  const fieldErrors = Object.fromEntries(
    (error.issues ?? []).map((issue) => [issue.path, issue.message]),
  );
  return {
    error: error.issues?.length ? "Revisá los campos marcados." : error.message,
    fieldErrors,
    values: valuesOf(formData),
  };
}

const cartaPath = (localId: string) => `/panel/${localId}/carta`;

/**
 * Invalida todas las páginas del panel. Next conserva ocultas las páginas visitadas (Activity):
 * sin esto, después de crear o editar se podía volver a una carta o a un formulario con datos viejos.
 */
const revalidatePanel = () => revalidatePath("/panel/[localId]", "layout");

// ── Categorías ──

export async function createCategory(
  localId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const result = await apiFetch(`/locals/${localId}/categories`, {
    method: "POST",
    body: { name: text(formData, "name") },
  });
  if (!result.ok) return failure(result.error, formData);
  revalidatePanel();
  return null;
}

/** Campos ocultos: localId, categoryId. */
export async function renameCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const path = `/locals/${idFrom(formData, "localId")}/categories/${idFrom(formData, "categoryId")}`;
  const result = await apiFetch(path, { method: "PATCH", body: { name: text(formData, "name") } });
  if (!result.ok) return failure(result.error, formData);
  revalidatePanel();
  return null;
}

/** Campos ocultos: localId, categoryId. */
export async function deleteCategory(formData: FormData) {
  const path = `/locals/${idFrom(formData, "localId")}/categories/${idFrom(formData, "categoryId")}`;
  await apiFetch(path, { method: "DELETE" });
  revalidatePanel();
}

// ── Productos ──

function productBody(formData: FormData) {
  return {
    name: text(formData, "name"),
    description: optionalText(formData, "description"),
    price: parseMoney(text(formData, "price")),
    categoryId: optionalText(formData, "categoryId"),
    stock: optionalInt(formData, "stock"),
    available: formData.get("available") === "on",
    optionGroupIds: formData.getAll("optionGroupIds").map(String),
  };
}

async function saveProduct(
  localId: string,
  productId: string | null,
  formData: FormData,
): Promise<FormState> {
  const body = productBody(formData);
  if (Number.isNaN(body.price)) {
    return {
      error: "Revisá los campos marcados.",
      fieldErrors: { price: "Ingresá un precio válido, por ejemplo 9.500" },
      values: valuesOf(formData),
    };
  }
  const result = productId
    ? await apiFetch(`/locals/${localId}/products/${productId}`, { method: "PATCH", body })
    : await apiFetch(`/locals/${localId}/products`, { method: "POST", body });
  if (!result.ok) return failure(result.error, formData);
  revalidatePanel();
  redirect(cartaPath(localId));
}

export async function createProduct(localId: string, _prev: FormState, formData: FormData) {
  return saveProduct(localId, null, formData);
}

export async function updateProduct(
  localId: string,
  productId: string,
  _prev: FormState,
  formData: FormData,
) {
  return saveProduct(localId, productId, formData);
}

/** Campos ocultos: localId, productId, available ("true" o "false"). */
export async function setProductAvailable(formData: FormData) {
  const path = `/locals/${idFrom(formData, "localId")}/products/${idFrom(formData, "productId")}`;
  await apiFetch(path, {
    method: "PATCH",
    body: { available: text(formData, "available") === "true" },
  });
  revalidatePanel();
}

export async function deleteProduct(localId: string, productId: string) {
  await apiFetch(`/locals/${localId}/products/${productId}`, { method: "DELETE" });
  revalidatePanel();
  redirect(cartaPath(localId));
}

// ── Grupos de opciones ──

function optionGroupBody(formData: FormData) {
  return {
    name: text(formData, "name"),
    minSelect: Number(text(formData, "minSelect")),
    maxSelect: Number(text(formData, "maxSelect")),
  };
}

export async function createOptionGroup(
  localId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const result = await apiFetch(`/locals/${localId}/option-groups`, {
    method: "POST",
    body: optionGroupBody(formData),
  });
  if (!result.ok) return failure(result.error, formData);
  revalidatePanel();
  return null;
}

const groupPath = (formData: FormData) =>
  `/locals/${idFrom(formData, "localId")}/option-groups/${idFrom(formData, "groupId")}`;

/** Campos ocultos: localId, groupId. */
export async function updateOptionGroup(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await apiFetch(groupPath(formData), {
    method: "PATCH",
    body: optionGroupBody(formData),
  });
  if (!result.ok) return failure(result.error, formData);
  revalidatePanel();
  return null;
}

/** Campos ocultos: localId, groupId. */
export async function deleteOptionGroup(formData: FormData) {
  await apiFetch(groupPath(formData), { method: "DELETE" });
  revalidatePanel();
}

/** Campos ocultos: localId, groupId. */
export async function addOption(_prev: FormState, formData: FormData): Promise<FormState> {
  const rawDelta = text(formData, "priceDelta");
  const priceDelta = rawDelta === "" ? 0 : parseMoney(rawDelta);
  if (Number.isNaN(priceDelta)) {
    return {
      error: "Revisá los campos marcados.",
      fieldErrors: { priceDelta: "Ingresá un monto válido" },
      values: valuesOf(formData),
    };
  }
  const result = await apiFetch(`${groupPath(formData)}/options`, {
    method: "POST",
    body: { name: text(formData, "name"), priceDelta },
  });
  if (!result.ok) return failure(result.error, formData);
  revalidatePanel();
  return null;
}

/** Campos ocultos: localId, groupId, optionId, available ("true" o "false"). */
export async function setOptionAvailable(formData: FormData) {
  await apiFetch(`${groupPath(formData)}/options/${idFrom(formData, "optionId")}`, {
    method: "PATCH",
    body: { available: text(formData, "available") === "true" },
  });
  revalidatePanel();
}

// ── Pedidos ──

/**
 * Campos ocultos: localId, orderId. El botón que se toca manda `to` (el estado nuevo).
 * La API valida la transición con @dash/core; si otro la cambió antes, devuelve el aviso.
 */
export async function transitionOrder(_prev: FormState, formData: FormData): Promise<FormState> {
  const path = `/locals/${idFrom(formData, "localId")}/orders/${idFrom(formData, "orderId")}/transition`;
  const result = await apiFetch(path, { method: "POST", body: { to: text(formData, "to") } });
  // Siempre se refresca: si hubo un conflicto, el tablero muestra el estado real.
  revalidatePanel();
  return result.ok ? null : { error: result.error.message };
}

/** Arrastrar en el tablero: lleva el pedido a otra columna. La API decide qué pasos aplica. */
export async function moveOrder(
  localId: string,
  orderId: string,
  column: BoardColumn,
): Promise<FormState> {
  const path = `/locals/${encodeURIComponent(localId)}/orders/${encodeURIComponent(orderId)}/move`;
  const result = await apiFetch(path, { method: "POST", body: { column } });
  revalidatePanel();
  return result.ok ? null : { error: result.error.message };
}

/** Campos ocultos: localId, groupId, optionId. */
export async function deleteOption(formData: FormData) {
  await apiFetch(`${groupPath(formData)}/options/${idFrom(formData, "optionId")}`, {
    method: "DELETE",
  });
  revalidatePanel();
}

// ── Pedidos cargados desde el panel ──

export type PanelOrderInput = {
  type: "DELIVERY" | "TAKEAWAY" | "DINE_IN";
  name: string;
  phone: string;
  address: string;
  notes: string;
  sendToKitchen: boolean;
  items: { productId: string; quantity: number; optionIds: string[]; notes?: string }[];
  /** Mesa a cuya cuenta se suma (solo para comer en el local). */
  tableId?: string;
};

export type PanelOrderResult =
  { ok: true; number: number } | { ok: false; error: string; fieldErrors: Record<string, string> };

const ORDER_FIELD = {
  "customer.name": "name",
  "customer.phone": "phone",
  address: "address",
  tableId: "tableId",
} as const;

/** Pedido que toma alguien del local (por teléfono o en el mostrador). */
export async function createPanelOrder(
  localId: string,
  input: PanelOrderInput,
): Promise<PanelOrderResult> {
  const result = await apiFetch<{ number: number }>(
    `/locals/${encodeURIComponent(localId)}/orders`,
    {
      method: "POST",
      body: {
        type: input.type,
        customer: {
          name: input.name.trim() || undefined,
          phone: input.phone.trim() ? normalizePhone(input.phone) : "",
        },
        address: input.type === "DELIVERY" ? input.address : undefined,
        notes: input.notes.trim() || undefined,
        items: input.items,
        sendToKitchen: input.sendToKitchen,
        tableId: input.type === "DINE_IN" && input.tableId ? input.tableId : undefined,
      },
    },
  );
  if (result.ok) {
    revalidatePanel();
    return { ok: true, number: result.data.number };
  }
  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues ?? []) {
    const field = ORDER_FIELD[issue.path as keyof typeof ORDER_FIELD];
    if (field) fieldErrors[field] = issue.message;
  }
  return {
    ok: false,
    fieldErrors,
    error:
      Object.keys(fieldErrors).length > 0 ? "Revisá los datos marcados." : result.error.message,
  };
}

/** Clientes del local que coinciden con lo escrito (teléfono o nombre). */
export async function searchCustomers(localId: string, query: string): Promise<CustomerMatch[]> {
  const result = await apiFetch<CustomerMatch[]>(
    `/locals/${encodeURIComponent(localId)}/customers?q=${encodeURIComponent(query)}`,
  );
  return result.ok ? result.data : [];
}

// ── Simulador del agente de WhatsApp ──

export type AgentMessage = { role: "user" | "assistant"; content: string };

const conversationPath = (localId: string, phone: string) =>
  `/locals/${encodeURIComponent(localId)}/agent/conversations/${encodeURIComponent(phone.replace(/\D/g, ""))}`;

/** La conversación guardada con ese teléfono de prueba. */
export async function agentConversation(localId: string, phone: string): Promise<AgentMessage[]> {
  const result = await apiFetch<{ messages: AgentMessage[] }>(conversationPath(localId, phone));
  return result.ok ? result.data.messages : [];
}

/** Le escribe al agente como si fuera un cliente. Si confirma un pedido, entra a la comanda. */
export async function agentSend(
  localId: string,
  phone: string,
  text: string,
): Promise<{ ok: true; reply: string } | { ok: false; error: string }> {
  const result = await apiFetch<{ reply: string }>(`${conversationPath(localId, phone)}/messages`, {
    method: "POST",
    body: { text },
  });
  if (!result.ok) return { ok: false, error: result.error.message };
  revalidatePanel();
  return { ok: true, reply: result.data.reply };
}

/** Borra la conversación (y el pedido a medio armar) para empezar de cero. */
export async function agentReset(localId: string, phone: string) {
  await apiFetch(conversationPath(localId, phone), { method: "DELETE" });
}
