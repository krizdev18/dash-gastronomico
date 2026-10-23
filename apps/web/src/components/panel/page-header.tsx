import type { ReactNode } from "react";

/**
 * Encabezado de sección: una etiqueta chica en mayúsculas, el título en Bricolage pesada con una
 * segunda parte en el color de acento, y opcionalmente una bajada y acciones a la derecha.
 */
export function PageHeader({
  eyebrow,
  title,
  accent,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  accent?: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-6">
      <div className="grid gap-3">
        <p className="text-sm font-medium tracking-[0.08em] text-muted-foreground uppercase">
          {eyebrow}
        </p>
        <h1 className="font-display text-5xl leading-[0.95] sm:text-6xl">
          {title}
          {accent && (
            <>
              {" "}
              <span className="text-primary-ink">{accent}</span>
            </>
          )}
        </h1>
        {description && <p className="max-w-xl text-lg text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** Tarjeta con un número grande, como las del resumen de la carta. */
export function StatTile({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  tone?: "default" | "success" | "destructive";
}) {
  const toneClass = {
    default: "text-foreground",
    success: "text-success",
    destructive: "text-destructive",
  }[tone];
  return (
    <div className="rounded-2xl border bg-card p-3 sm:p-5">
      <p className="text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">
        {label}
      </p>
      <p className={`mt-2 font-display text-4xl leading-none sm:text-5xl ${toneClass}`}>{value}</p>
    </div>
  );
}
