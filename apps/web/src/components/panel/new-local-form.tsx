"use client";

import { Bike, Check, Store, UtensilsCrossed } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useId, useState, useTransition } from "react";
import { checkSlug, createLocal } from "@/app/panel/local-actions";
import { SlugField, slugify } from "@/components/panel/slug-field";
import { cn } from "@/lib/utils";

type OrderType = "DELIVERY" | "TAKEAWAY" | "DINE_IN";

export const ORDER_TYPE_OPTIONS = [
  { value: "TAKEAWAY", label: "Retiro en el local", icon: Store },
  { value: "DELIVERY", label: "Envío a domicilio", icon: Bike },
  { value: "DINE_IN", label: "Mesas en el local", icon: UtensilsCrossed },
] as const;

/** Paso 2 del registro: el local. Lo demás (logo, colores, horarios, carta) va en Ajustes. */
export function NewLocalForm() {
  const id = useId();
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [orderTypes, setOrderTypes] = useState<OrderType[]>(["TAKEAWAY", "DELIVERY"]);
  const [whatsapp, setWhatsapp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  // Mientras no lo toque, el link sigue al nombre.
  const effectiveSlug = slugTouched ? slug : slugify(name);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createLocal({
        name,
        slug: effectiveSlug.replace(/-+$/, ""),
        orderTypes,
        whatsappPhone: whatsapp,
      });
      if (!result.ok) {
        setError(result.error);
        setFieldErrors(result.fieldErrors);
        return;
      }
      router.push(`/panel/${result.local.id}/ajustes?bienvenida=1`);
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-6 rounded-3xl border bg-card p-6 sm:p-8">
      <div className="grid gap-1.5">
        <label htmlFor={`${id}-name`} className="text-sm font-semibold">
          Nombre del local
        </label>
        <input
          id={`${id}-name`}
          required
          autoFocus
          maxLength={60}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ej.: La Esquina de Palermo"
          aria-invalid={!!fieldErrors.name || undefined}
          className="h-11 rounded-lg border bg-background px-3 text-base outline-none focus:border-primary aria-invalid:border-destructive"
        />
        {fieldErrors.name && <p className="text-sm text-destructive">{fieldErrors.name}</p>}
      </div>

      <SlugField
        id={`${id}-slug`}
        value={effectiveSlug}
        onChange={(value) => {
          setSlugTouched(true);
          setSlug(value);
        }}
        error={fieldErrors.slug}
        check={checkSlug}
      />

      <fieldset className="grid gap-2">
        <legend className="text-sm font-semibold">¿Cómo te pueden pedir?</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {ORDER_TYPE_OPTIONS.map(({ value, label, icon: Icon }) => {
            const checked = orderTypes.includes(value);
            return (
              <label
                key={value}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-xl border-2 px-3 py-3 text-sm font-medium has-focus-visible:ring-2 has-focus-visible:ring-ring",
                  checked ? "border-primary bg-accent" : "border-border",
                )}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setOrderTypes((current) =>
                      checked ? current.filter((type) => type !== value) : [...current, value],
                    )
                  }
                  className="sr-only"
                />
                <Icon aria-hidden className="size-4 shrink-0" />
                {label}
                {checked && <Check aria-hidden className="ml-auto size-4 text-primary-ink" />}
              </label>
            );
          })}
        </div>
        {(fieldErrors.orderTypes || orderTypes.length === 0) && (
          <p className="text-sm text-destructive">
            {fieldErrors.orderTypes ?? "Elegí al menos una forma de pedir."}
          </p>
        )}
      </fieldset>

      <div className="grid gap-1.5">
        <label htmlFor={`${id}-wa`} className="text-sm font-semibold">
          WhatsApp del local <span className="font-normal text-muted-foreground">(opcional)</span>
        </label>
        <input
          id={`${id}-wa`}
          type="tel"
          inputMode="tel"
          value={whatsapp}
          onChange={(event) => setWhatsapp(event.target.value)}
          placeholder="11 5555 1234"
          aria-invalid={!!fieldErrors.whatsappPhone || undefined}
          className="h-11 rounded-lg border bg-background px-3 text-base outline-none focus:border-primary aria-invalid:border-destructive"
        />
        <p
          className={cn(
            "text-sm",
            fieldErrors.whatsappPhone ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {fieldErrors.whatsappPhone ??
            "Donde tus clientes te mandan los pedidos. Lo podés cargar después."}
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending || !name.trim() || orderTypes.length === 0}
        className="h-12 rounded-xl bg-primary font-semibold text-primary-foreground transition-transform active:scale-[0.99] disabled:opacity-50"
      >
        {pending ? "Creando tu local…" : "Crear mi local"}
      </button>
    </form>
  );
}
