"use client";

import { Check, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

/** "La Esquiña de Palermo" → "la-esquina-de-palermo", como lo arma la API. */
export function slugify(name: string) {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
}

/** Mientras se escribe: como slugify, pero deja el guion del final (para poder seguir escribiendo). */
const cleanWhileTyping = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .slice(0, 40);

type Availability = { available: boolean; reason?: string; suggestion?: string };
const noop = () => () => {};

/**
 * El link de la carta (/carta/<slug>), con el dominio adelante y un aviso de si está libre.
 * `current` es el link que el local ya tiene: ese no se consulta (es suyo).
 */
export function SlugField({
  id,
  value,
  onChange,
  error,
  check,
  current,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  check: (slug: string) => Promise<Availability>;
  current?: string;
}) {
  // El dominio se conoce en el navegador; en el servidor se muestra sin él.
  const origin = useSyncExternalStore(
    noop,
    () => window.location.host,
    () => "",
  );
  const [result, setResult] = useState<{ slug: string; availability: Availability } | null>(null);

  useEffect(() => {
    if (!value || value === current) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const availability = await check(value);
      if (!cancelled) setResult({ slug: value, availability });
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value, current, check]);

  // Solo vale el resultado del link que está escrito ahora.
  const availability =
    value && value !== current && result?.slug === value ? result.availability : null;

  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        Link de tu carta
      </label>
      <div
        className={cn(
          "flex h-11 items-center overflow-hidden rounded-lg border bg-background focus-within:border-primary",
          (error || availability?.available === false) && "border-destructive",
        )}
      >
        <span className="shrink-0 pl-3 text-sm text-muted-foreground">
          {origin ? `${origin}/carta/` : "/carta/"}
        </span>
        <input
          id={id}
          value={value}
          onChange={(event) => onChange(cleanWhileTyping(event.target.value))}
          spellCheck={false}
          autoCapitalize="none"
          maxLength={40}
          aria-invalid={!!error || availability?.available === false || undefined}
          className="h-full min-w-0 flex-1 bg-transparent pr-3 text-base outline-none"
        />
        {availability?.available && (
          <Check aria-label="Disponible" className="mr-3 size-4 shrink-0 text-success" />
        )}
        {availability?.available === false && (
          <X aria-hidden className="mr-3 size-4 shrink-0 text-destructive" />
        )}
      </div>
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : availability?.available === false ? (
        <p className="text-sm text-destructive">
          {availability.reason}.
          {availability.suggestion && (
            <>
              {" "}
              <button
                type="button"
                onClick={() => onChange(availability.suggestion!)}
                className="font-semibold underline underline-offset-2"
              >
                Usar {availability.suggestion}
              </button>
            </>
          )}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">
          Es el link que vas a compartir. Lo podés cambiar después.
        </p>
      )}
    </div>
  );
}
