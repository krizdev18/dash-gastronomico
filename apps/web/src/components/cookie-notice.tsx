"use client";

import { Cookie } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

// Platón solo usa cookies y almacenamiento necesarios (sesión, pedido en curso, tema): no hay
// publicidad ni analítica, así que el aviso informa y no pide elegir. Se muestra hasta que la
// persona lo cierra; eso se recuerda en el navegador.
export const COOKIE_NOTICE_KEY = "platon:cookies";

const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function seen() {
  try {
    return localStorage.getItem(COOKIE_NOTICE_KEY) === "ok";
  } catch {
    // Sin acceso al almacenamiento (navegación privada estricta): no insistir.
    return true;
  }
}

/** Aviso de cookies y datos, abajo a la izquierda. En el servidor no se muestra (no se sabe si ya lo vio). */
export function CookieNotice({ className }: { className?: string }) {
  const visible = !useSyncExternalStore(subscribe, seen, () => true);
  if (!visible) return null;

  function accept() {
    try {
      localStorage.setItem(COOKIE_NOTICE_KEY, "ok");
    } catch {
      // Si no se puede guardar, igual se cierra por ahora.
    }
    for (const listener of listeners) listener();
  }

  return (
    <section
      aria-label="Aviso de cookies"
      className={cn(
        "fixed inset-x-3 bottom-3 z-50 grid gap-3 rounded-2xl border bg-card p-4 text-sm shadow-xl shadow-black/10 sm:right-auto sm:left-4 sm:max-w-sm",
        className,
      )}
    >
      <p className="flex items-start gap-2.5">
        <Cookie aria-hidden className="mt-0.5 size-4 shrink-0 text-primary-ink" />
        <span>
          Usamos cookies y el almacenamiento del navegador solo para lo necesario: mantener tu
          sesión, guardar tu pedido y recordar el tema. No usamos cookies de publicidad ni de
          seguimiento.
        </span>
      </p>
      <div className="flex items-center justify-end gap-4">
        <Link href="/privacidad#cookies" className="font-medium underline-offset-4 hover:underline">
          Más información
        </Link>
        <button
          type="button"
          onClick={accept}
          className="h-9 rounded-lg bg-primary px-4 font-semibold text-primary-foreground"
        >
          Entendido
        </button>
      </div>
    </section>
  );
}
