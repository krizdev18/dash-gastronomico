"use client";

import { Check } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { checkSlug, type SaveResult, updateLocal } from "@/app/panel/local-actions";
import { ORDER_TYPE_OPTIONS } from "@/components/panel/new-local-form";
import { SlugField } from "@/components/panel/slug-field";
import type { Local } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Field, fieldClass, SettingsSection } from "./settings-section";

type OrderType = Local["orderTypes"][number];

/** Estado compartido por las secciones: guardando, guardado y errores. */
export function useSave() {
  const [pending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  function run(action: () => Promise<SaveResult>, onSaved?: (local: Local) => void) {
    setSaved(false);
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        setFieldErrors({});
        setSaved(true);
        onSaved?.(result.local);
      } else {
        setError(result.error);
        setFieldErrors(result.fieldErrors);
      }
    });
  }
  return { pending, saved, error, fieldErrors, run };
}

/** Nombre, link de la carta, WhatsApp y cómo se puede pedir. */
export function LocalSettings({ local }: { local: Local }) {
  const id = useId();
  const [name, setName] = useState(local.name);
  const [slug, setSlug] = useState(local.slug);
  const [whatsapp, setWhatsapp] = useState(local.whatsappPhone ? `+${local.whatsappPhone}` : "");
  const [orderTypes, setOrderTypes] = useState<OrderType[]>(local.orderTypes);
  const [savedSlug, setSavedSlug] = useState(local.slug);
  const save = useSave();

  return (
    <SettingsSection
      id="local"
      title="Tu local"
      description="Cómo se llama, el link de tu carta y por dónde te escriben."
      onSubmit={() =>
        save.run(
          () =>
            updateLocal(local.id, {
              name,
              slug: slug.replace(/-+$/, ""),
              whatsappPhone: whatsapp,
              orderTypes,
            }),
          (updated) => setSavedSlug(updated.slug),
        )
      }
      pending={save.pending}
      saved={save.saved}
      error={save.error}
    >
      <Field label="Nombre" htmlFor={`${id}-name`} error={save.fieldErrors.name}>
        <input
          id={`${id}-name`}
          required
          maxLength={60}
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={!!save.fieldErrors.name || undefined}
          className={fieldClass}
        />
      </Field>
      <SlugField
        id={`${id}-slug`}
        value={slug}
        onChange={setSlug}
        error={save.fieldErrors.slug}
        check={checkSlug}
        current={savedSlug}
      />
      <Field
        label="WhatsApp del local"
        htmlFor={`${id}-wa`}
        hint="Donde tus clientes mandan los pedidos que arman en la carta."
        error={save.fieldErrors.whatsappPhone}
      >
        <input
          id={`${id}-wa`}
          type="tel"
          inputMode="tel"
          value={whatsapp}
          onChange={(event) => setWhatsapp(event.target.value)}
          placeholder="11 5555 1234"
          aria-invalid={!!save.fieldErrors.whatsappPhone || undefined}
          className={fieldClass}
        />
      </Field>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-semibold">¿Cómo te pueden pedir?</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {ORDER_TYPE_OPTIONS.map(({ value, label, icon: Icon }) => {
            const checked = orderTypes.includes(value);
            return (
              <label
                key={value}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-xl border-2 px-3 py-2.5 text-sm font-medium has-focus-visible:ring-2 has-focus-visible:ring-ring",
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
        {save.fieldErrors.orderTypes && (
          <p className="text-sm text-destructive">{save.fieldErrors.orderTypes}</p>
        )}
      </fieldset>
    </SettingsSection>
  );
}
