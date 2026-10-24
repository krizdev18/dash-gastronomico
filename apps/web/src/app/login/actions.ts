"use server";

import { redirect } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { clearSessionCookie, getSessionToken, setSessionCookie } from "@/lib/session";
import type { Me } from "@/lib/types";

export type LoginState = { error: string; email: string } | null;

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  const result = await apiFetch<{ token: string; expiresAt: string }>("/auth/login", {
    method: "POST",
    body: { email, password },
  });
  if (!result.ok) {
    const error =
      result.error.status === 429
        ? "Demasiados intentos. Esperá un minuto y probá de nuevo."
        : result.error.status === 401
          ? "Email o contraseña incorrectos."
          : "No pudimos iniciar sesión. Probá de nuevo en unos segundos.";
    return { error, email };
  }

  const { token, expiresAt } = result.data;
  await setSessionCookie(token, expiresAt);
  redirect(await homeFor(token));
}

/** Con un solo local va directo a su panel; con varios, a elegir; sin ninguno, a crear el suyo. */
async function homeFor(token: string) {
  const me = await apiFetch<Me>("/auth/me", { token });
  const memberships = me.ok ? me.data.memberships : [];
  if (memberships.length === 0) return "/panel/nuevo";
  return memberships.length === 1 ? `/panel/${memberships[0]!.localId}/pedidos` : "/panel";
}

export async function logout() {
  const token = await getSessionToken();
  if (token) await apiFetch("/auth/logout", { method: "POST", token });
  await clearSessionCookie();
}
