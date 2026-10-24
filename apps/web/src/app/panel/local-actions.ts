"use server";

import { revalidatePath } from "next/cache";
import { apiFetch } from "@/lib/api";
import { normalizePhone } from "@/lib/carta";
import type { Local, OpeningHours } from "@/lib/types";

// Alta del local y Ajustes. Se llaman desde formularios del cliente que muestran el resultado ahí
// mismo (sin recargar), por eso devuelven el local actualizado o los errores por campo.

export type SaveResult =
  { ok: true; local: Local } | { ok: false; error: string; fieldErrors: Record<string, string> };

type OrderType = "DELIVERY" | "TAKEAWAY" | "DINE_IN";

function failure(error: { message: string; issues?: { path: string; message: string }[] }) {
  const fieldErrors = Object.fromEntries(
    (error.issues ?? []).map((issue) => [issue.path, issue.message]),
  );
  return {
    ok: false as const,
    fieldErrors,
    error: Object.keys(fieldErrors).length > 0 ? "Revisá los datos marcados." : error.message,
  };
}

async function save(path: string, method: string, body: unknown): Promise<SaveResult> {
  const result = await apiFetch<Local>(path, { method, body });
  if (!result.ok) return failure(result.error);
  // El encabezado del panel (nombre, logo, color) y la carta usan estos datos.
  revalidatePath("/panel", "layout");
  return { ok: true, local: result.data };
}

const localPath = (localId: string) => `/locals/${encodeURIComponent(localId)}`;
const phone = (value: string) => (value.trim() ? normalizePhone(value) : "");

/** ¿Está libre este link de carta? Si no, una sugerencia. */
export async function checkSlug(
  slug: string,
): Promise<{ available: boolean; reason?: string; suggestion?: string }> {
  const result = await apiFetch<{ available: boolean; reason?: string; suggestion?: string }>(
    `/locals/slug-disponible?slug=${encodeURIComponent(slug)}`,
  );
  return result.ok ? result.data : { available: true };
}

export async function createLocal(input: {
  name: string;
  slug: string;
  orderTypes: OrderType[];
  whatsappPhone: string;
}): Promise<SaveResult> {
  return save("/locals", "POST", {
    name: input.name,
    slug: input.slug || undefined,
    orderTypes: input.orderTypes,
    whatsappPhone: phone(input.whatsappPhone),
  });
}

export async function updateLocal(
  localId: string,
  input: {
    name?: string;
    slug?: string;
    orderTypes?: OrderType[];
    whatsappPhone?: string;
    branding?: Record<string, string>;
    agent?: Record<string, string>;
  },
): Promise<SaveResult> {
  return save(localPath(localId), "PATCH", {
    ...input,
    whatsappPhone: input.whatsappPhone === undefined ? undefined : phone(input.whatsappPhone),
  });
}

export async function saveHours(localId: string, hours: OpeningHours[]): Promise<SaveResult> {
  return save(`${localPath(localId)}/hours`, "PUT", hours);
}

/** El logo llega ya achicado por el navegador (ver LogoField). */
export async function uploadLogo(localId: string, dataUrl: string): Promise<SaveResult> {
  return save(`${localPath(localId)}/logo`, "PUT", { dataUrl });
}

export async function removeLogo(localId: string): Promise<SaveResult> {
  return save(`${localPath(localId)}/logo`, "DELETE", undefined);
}
