"use server";

import { apiFetch } from "@/lib/api";
import { normalizePhone } from "@/lib/carta";

export type PlaceOrderInput = {
  type: "DELIVERY" | "TAKEAWAY";
  name: string;
  phone: string;
  address?: string;
  notes?: string;
  items: { productId: string; quantity: number; optionIds: string[]; notes?: string }[];
};

export type PlaceOrderResult =
  | { ok: true; trackingCode: string; number: number }
  | { ok: false; error: string; fieldErrors: Record<string, string> };

// Nombres de los campos de la API → campos del formulario de la carta.
const FIELD = { "customer.name": "name", "customer.phone": "phone", address: "address" } as const;

/** Confirma el pedido de la carta online. Sin login: la API valida todo y recalcula los precios. */
export async function placeOrder(slug: string, input: PlaceOrderInput): Promise<PlaceOrderResult> {
  const result = await apiFetch<{ trackingCode: string; number: number }>(
    `/menu/${encodeURIComponent(slug)}/orders`,
    {
      method: "POST",
      // Sin sesión: el pedido es del cliente, aunque quien lo pruebe tenga el panel abierto.
      token: "",
      body: {
        type: input.type,
        customer: { name: input.name, phone: normalizePhone(input.phone) },
        address: input.type === "DELIVERY" ? input.address : undefined,
        notes: input.notes || undefined,
        items: input.items,
      },
    },
  );
  if (result.ok) return { ok: true, ...result.data };

  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues ?? []) {
    const field = FIELD[issue.path as keyof typeof FIELD];
    if (field) fieldErrors[field] = issue.message;
  }
  const productProblem = result.error.issues?.some((issue) => issue.path.startsWith("items"));
  return {
    ok: false,
    fieldErrors,
    error:
      Object.keys(fieldErrors).length > 0 && !productProblem
        ? "Revisá los datos marcados."
        : result.error.message,
  };
}

export type CartDraft = {
  code: string;
  whatsappPhone: string | null;
  total: number;
  lines: { quantity: number; productName: string; options: string[]; notes: string | null }[];
};

/** Guarda el pedido para terminarlo por WhatsApp y devuelve su código. Valida igual que un pedido. */
export async function createCartDraft(
  slug: string,
  items: PlaceOrderInput["items"],
): Promise<{ ok: true; draft: CartDraft } | { ok: false; error: string }> {
  const result = await apiFetch<CartDraft>(`/menu/${encodeURIComponent(slug)}/drafts`, {
    method: "POST",
    token: "",
    body: { items },
  });
  return result.ok ? { ok: true, draft: result.data } : { ok: false, error: result.error.message };
}
