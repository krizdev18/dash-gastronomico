"use server";

import { revalidatePath } from "next/cache";
import { type ApiError, apiFetch } from "@/lib/api";
import type { FormState } from "./actions";

// Acciones del salón. Las de cada mesa reciben los ids en campos ocultos (ver la nota en actions.ts):
// en el salón hay un formulario por mesa y la página se recarga cada pocos segundos.

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "").trim();
const idFrom = (formData: FormData, key: string) => encodeURIComponent(text(formData, key));
const revalidatePanel = () => revalidatePath("/panel/[localId]", "layout");

function failure(error: ApiError): FormState {
  const fieldErrors = Object.fromEntries(
    (error.issues ?? []).map((issue) => [issue.path, issue.message]),
  );
  return { error: error.message, fieldErrors };
}

const tablePath = (formData: FormData) =>
  `/locals/${idFrom(formData, "localId")}/tables/${idFrom(formData, "tableId")}`;

// ── El día a día ──

/** Campos ocultos: localId, tableId. Opcional: guests. */
export async function openTable(_prev: FormState, formData: FormData): Promise<FormState> {
  const guests = Number(text(formData, "guests"));
  const result = await apiFetch(`${tablePath(formData)}/open`, {
    method: "POST",
    body: guests > 0 ? { guests } : {},
  });
  // Siempre se refresca: si otro ya la ocupó, el salón muestra el estado real.
  revalidatePanel();
  return result.ok ? null : failure(result.error);
}

/** Campos ocultos: localId, tableId. El botón que se toca manda `status`. */
export async function setTableStatus(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await apiFetch(`${tablePath(formData)}/status`, {
    method: "POST",
    body: { status: text(formData, "status") },
  });
  revalidatePanel();
  return result.ok ? null : failure(result.error);
}

/** Campos ocultos: localId, tableId. Cierra la cuenta y libera la mesa. */
export async function closeTable(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await apiFetch(`${tablePath(formData)}/close`, { method: "POST" });
  revalidatePanel();
  return result.ok ? null : failure(result.error);
}

// ── Armado del salón ──

/** Campos ocultos: localId. */
export async function createArea(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await apiFetch(`/locals/${idFrom(formData, "localId")}/table-areas`, {
    method: "POST",
    body: { name: text(formData, "name"), columns: Number(text(formData, "columns")) || 6 },
  });
  if (!result.ok) return failure(result.error);
  revalidatePanel();
  return null;
}

/** Campos ocultos: localId, areaId. */
export async function updateArea(_prev: FormState, formData: FormData): Promise<FormState> {
  const path = `/locals/${idFrom(formData, "localId")}/table-areas/${idFrom(formData, "areaId")}`;
  const result = await apiFetch(path, {
    method: "PATCH",
    body: { name: text(formData, "name"), columns: Number(text(formData, "columns")) },
  });
  if (!result.ok) return failure(result.error);
  revalidatePanel();
  return null;
}

/** Campos ocultos: localId, areaId. */
export async function deleteArea(_prev: FormState, formData: FormData): Promise<FormState> {
  const path = `/locals/${idFrom(formData, "localId")}/table-areas/${idFrom(formData, "areaId")}`;
  const result = await apiFetch(path, { method: "DELETE" });
  revalidatePanel();
  return result.ok ? null : failure(result.error);
}

/** Campos ocultos: localId, areaId. Sin nombre, la mesa toma el número que sigue. */
export async function createTable(_prev: FormState, formData: FormData): Promise<FormState> {
  const name = text(formData, "name");
  const result = await apiFetch(`/locals/${idFrom(formData, "localId")}/tables`, {
    method: "POST",
    body: {
      areaId: text(formData, "areaId"),
      ...(name ? { name } : {}),
      seats: Number(text(formData, "seats")) || 4,
    },
  });
  if (!result.ok) return failure(result.error);
  revalidatePanel();
  return null;
}

/** Campos ocultos: localId, tableId. */
export async function updateTable(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await apiFetch(tablePath(formData), {
    method: "PATCH",
    body: { name: text(formData, "name"), seats: Number(text(formData, "seats")) },
  });
  if (!result.ok) return failure(result.error);
  revalidatePanel();
  return null;
}

/** Campos ocultos: localId, tableId. */
export async function deleteTable(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await apiFetch(tablePath(formData), { method: "DELETE" });
  revalidatePanel();
  return result.ok ? null : failure(result.error);
}

/** Arrastrar una mesa a una celda del editor. Si estaba ocupada, intercambian lugar. */
export async function placeTable(
  localId: string,
  tableId: string,
  cell: { areaId: string; x: number; y: number },
): Promise<FormState> {
  const path = `/locals/${encodeURIComponent(localId)}/tables/${encodeURIComponent(tableId)}/place`;
  const result = await apiFetch(path, { method: "POST", body: cell });
  revalidatePanel();
  return result.ok ? null : failure(result.error);
}
