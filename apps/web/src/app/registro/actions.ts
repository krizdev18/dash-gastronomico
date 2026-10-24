"use server";

import { redirect } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { setSessionCookie } from "@/lib/session";

export type RegisterState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  values: { name: string; email: string };
} | null;

/** Crea la cuenta, deja la sesión iniciada y sigue a crear el local. */
export async function register(_prev: RegisterState, formData: FormData): Promise<RegisterState> {
  const values = {
    name: String(formData.get("name") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim(),
  };
  const result = await apiFetch<{ token: string; expiresAt: string }>("/auth/register", {
    method: "POST",
    // Sin sesión: aunque el navegador tenga otra abierta, esta es una cuenta nueva.
    token: "",
    body: { ...values, password: String(formData.get("password") ?? "") },
  });
  if (!result.ok) {
    const fieldErrors = Object.fromEntries(
      (result.error.issues ?? []).map((issue) => [issue.path, issue.message]),
    );
    return {
      values,
      fieldErrors,
      error:
        Object.keys(fieldErrors).length > 0
          ? "Revisá los datos marcados."
          : "No pudimos crear la cuenta. Probá de nuevo en unos segundos.",
    };
  }
  await setSessionCookie(result.data.token, result.data.expiresAt);
  redirect("/panel/nuevo");
}
