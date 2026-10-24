import { notFound, redirect } from "next/navigation";
import { getSessionToken } from "./session";

// Cliente de la API de A Punto. Se usa solo del lado del servidor (Server Components y Server Actions).
// Manda la sesión del usuario; si la API dice que no hay sesión válida, lleva al login.
export const API_URL = process.env.API_URL ?? "http://localhost:3001";

export type ApiError = {
  status: number;
  message: string;
  issues?: { path: string; message: string }[];
};
export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

export async function apiFetch<T>(
  path: string,
  {
    method = "GET",
    body,
    token,
  }: {
    method?: string;
    body?: unknown;
    /** Para usar una sesión recién creada, antes de que exista la cookie. */
    token?: string;
  } = {},
): Promise<ApiResult<T>> {
  const sessionToken = token ?? (await getSessionToken());
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["content-type"] = "application/json";
  if (sessionToken) headers.authorization = `Bearer ${sessionToken}`;

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 204) return { ok: true, data: undefined as T };
  // Sesión vencida o inexistente: al login. El login y el logout manejan su propio 401.
  if (res.status === 401 && path !== "/auth/login" && path !== "/auth/logout") redirect("/login");

  // Si en el puerto de la API responde otro programa (pasa en local), llega HTML en vez de JSON:
  // mejor un error claro que seguir con datos vacíos.
  if (res.ok && !res.headers.get("content-type")?.includes("application/json")) {
    throw new Error(
      `${API_URL}${path} respondió algo que no es la API (${res.headers.get("content-type") ?? "sin tipo"}). ¿Hay otro programa usando ese puerto?`,
    );
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const message = typeof json?.message === "string" ? json.message : "Error inesperado de la API";
    return { ok: false, error: { status: res.status, message, issues: json?.issues } };
  }
  return { ok: true, data: json as T };
}

/** Para lecturas: un 404 muestra la página de "no encontrado"; cualquier otro error va al error.tsx. */
export async function apiGet<T>(path: string): Promise<T> {
  const result = await apiFetch<T>(path);
  if (result.ok) return result.data;
  if (result.error.status === 404) notFound();
  throw new Error(`La API respondió ${result.error.status} en ${path}: ${result.error.message}`);
}

/**
 * Para las páginas públicas (la carta y el seguimiento): no manda la sesión, así la respuesta es la
 * misma para todos. Un 404 muestra "no encontrado".
 */
export async function publicApiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`);
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error(`La API respondió ${res.status} en ${path}`);
  return (await res.json()) as T;
}
