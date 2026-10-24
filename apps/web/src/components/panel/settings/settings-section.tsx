"use client";

import { Check } from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Estilo común de los campos de Ajustes. */
export const fieldClass =
  "h-10 w-full rounded-lg border bg-background px-3 text-base outline-none focus:border-primary aria-invalid:border-destructive";
export const textareaClass =
  "w-full resize-y rounded-lg border bg-background px-3 py-2 text-base outline-none focus:border-primary";

/**
 * Una sección de Ajustes: título, bajada, el formulario y su botón de guardar con el estado
 * ("Guardado" o el error). Cada sección se guarda por separado.
 */
export function SettingsSection({
  id,
  title,
  description,
  children,
  onSubmit,
  pending,
  saved,
  error,
  submitLabel = "Guardar",
}: {
  id: string;
  title: string;
  description: string;
  children: ReactNode;
  onSubmit: () => void;
  pending: boolean;
  saved: boolean;
  error: string | null;
  submitLabel?: string;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="scroll-mt-24 rounded-2xl border bg-card"
      id={id}
    >
      <form onSubmit={submit} aria-labelledby={`${id}-title`}>
        <header className="border-b px-5 py-4 sm:px-6">
          <h2 id={`${id}-title`} className="font-display text-2xl leading-tight">
            {title}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </header>
        <div className="grid gap-5 px-5 py-5 sm:px-6">{children}</div>
        <footer className="flex flex-wrap items-center justify-end gap-3 border-t px-5 py-3 sm:px-6">
          {error && (
            <p role="alert" className="mr-auto text-sm text-destructive">
              {error}
            </p>
          )}
          {saved && !error && (
            <p
              role="status"
              className="mr-auto inline-flex items-center gap-1.5 text-sm text-success"
            >
              <Check aria-hidden className="size-4" />
              Guardado
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className={cn(
              "h-10 rounded-lg bg-primary px-5 font-semibold text-primary-foreground transition-opacity",
              pending && "opacity-60",
            )}
          >
            {pending ? "Guardando…" : submitLabel}
          </button>
        </footer>
      </form>
    </section>
  );
}

/** Etiqueta, campo y su ayuda o error. */
export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : (
        hint && <p className="text-sm text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}
