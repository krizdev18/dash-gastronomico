"use client";

import { ImageUp, Trash2 } from "lucide-react";
import { type ChangeEvent, useId, useRef, useState, useTransition } from "react";
import { removeLogo, updateLocal, uploadLogo } from "@/app/panel/local-actions";
import type { Local } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useSave } from "./local-settings";
import { Field, fieldClass, SettingsSection } from "./settings-section";

/** Paletas listas: color principal, segundo color y fondo. Después se ajustan a mano. */
const PALETTES = [
  { name: "Pimentón", colors: ["#c2381f", "#1f3a33", "#f6f2ea"] },
  { name: "Bordó", colors: ["#7b1e2b", "#1c5c4a", "#f4ebdd"] },
  { name: "Oliva", colors: ["#4d5b23", "#2b2a26", "#f3f0e4"] },
  { name: "Marino", colors: ["#1e3a5f", "#c8553d", "#f4f1ec"] },
  { name: "Cacao", colors: ["#5b3a29", "#c7922f", "#f7f1e8"] },
  { name: "Tinta", colors: ["#16181d", "#e8492f", "#f4f3ef"] },
] as const;

const COLOR_FIELDS = [
  { key: "primaryColor", label: "Color principal", hint: "Botones y detalles" },
  { key: "secondaryColor", label: "Segundo color", hint: "La banda de categorías" },
  { key: "backgroundColor", label: "Fondo", hint: "El papel de la carta" },
] as const;

type Colors = Record<(typeof COLOR_FIELDS)[number]["key"], string>;

/** Logo, colores y frase: lo que hace que la carta se vea como el local. */
export function BrandSettings({ local }: { local: Local }) {
  const id = useId();
  const branding = local.branding ?? {};
  const [colors, setColors] = useState<Colors>({
    primaryColor: branding.primaryColor ?? "#c2381f",
    secondaryColor: branding.secondaryColor ?? "#1f3a33",
    backgroundColor: branding.backgroundColor ?? "#f6f2ea",
  });
  const [tagline, setTagline] = useState(branding.tagline ?? "");
  const [instagram, setInstagram] = useState(branding.instagram ?? "");
  const [logoUrl, setLogoUrl] = useState(branding.logoUrl ?? null);
  const save = useSave();

  return (
    <SettingsSection
      id="marca"
      title="Marca"
      description="Tu logo y tus colores. La carta online se arma sola con esto."
      onSubmit={() =>
        save.run(() => updateLocal(local.id, { branding: { ...colors, tagline, instagram } }))
      }
      pending={save.pending}
      saved={save.saved}
      error={save.error}
    >
      <LogoField localId={local.id} logoUrl={logoUrl} onChange={setLogoUrl} />

      <fieldset className="grid gap-3">
        <legend className="text-sm font-semibold">Colores</legend>
        <div className="flex flex-wrap gap-2">
          {PALETTES.map((palette) => {
            const active = palette.colors.every(
              (color, i) => color === colors[COLOR_FIELDS[i]!.key].toLowerCase(),
            );
            return (
              <button
                key={palette.name}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  setColors({
                    primaryColor: palette.colors[0],
                    secondaryColor: palette.colors[1],
                    backgroundColor: palette.colors[2],
                  })
                }
                className={cn(
                  "flex items-center gap-2 rounded-full border-2 py-1 pr-3 pl-1 text-sm font-medium",
                  active ? "border-primary" : "border-border hover:border-input",
                )}
              >
                <span aria-hidden className="flex">
                  {palette.colors.map((color) => (
                    <span
                      key={color}
                      className="-mr-1.5 size-5 rounded-full border-2 border-card last:mr-0"
                      style={{ background: color }}
                    />
                  ))}
                </span>
                {palette.name}
              </button>
            );
          })}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {COLOR_FIELDS.map(({ key, label, hint }) => (
            <div key={key} className="grid gap-1">
              <label htmlFor={`${id}-${key}`} className="text-sm font-medium">
                {label}
              </label>
              <div className="flex items-center gap-2 rounded-lg border bg-background p-1 pr-3">
                <input
                  id={`${id}-${key}`}
                  type="color"
                  value={colors[key]}
                  onChange={(event) => setColors({ ...colors, [key]: event.target.value })}
                  className="size-8 cursor-pointer rounded-md border-0 bg-transparent p-0"
                />
                <span className="font-mono text-sm uppercase">{colors[key]}</span>
              </div>
              <span className="text-xs text-muted-foreground">{hint}</span>
            </div>
          ))}
        </div>
      </fieldset>

      <Field
        label="Frase"
        htmlFor={`${id}-tagline`}
        hint="Va debajo del nombre en la carta. Ej.: “tu pausa en medio del caos”."
        error={save.fieldErrors["branding.tagline"]}
      >
        <input
          id={`${id}-tagline`}
          maxLength={80}
          value={tagline}
          onChange={(event) => setTagline(event.target.value)}
          className={fieldClass}
        />
      </Field>
      <Field label="Instagram" htmlFor={`${id}-ig`} hint="Ej.: @tulocal">
        <input
          id={`${id}-ig`}
          maxLength={40}
          value={instagram}
          onChange={(event) => setInstagram(event.target.value)}
          className={fieldClass}
        />
      </Field>

      <Preview name={local.name} tagline={tagline} colors={colors} logoUrl={logoUrl} />
    </SettingsSection>
  );
}

/** Cómo se va a ver el principio de la carta online, con los colores elegidos. */
function Preview({
  name,
  tagline,
  colors,
  logoUrl,
}: {
  name: string;
  tagline: string;
  colors: Colors;
  logoUrl: string | null;
}) {
  const ink = `color-mix(in oklch, ${colors.primaryColor} 22%, #16181d)`;
  return (
    <figure className="grid gap-2">
      <figcaption className="text-sm font-semibold">Así se ve tu carta</figcaption>
      <div
        aria-hidden
        className="overflow-hidden rounded-2xl border"
        style={{ background: colors.backgroundColor, color: ink }}
      >
        <div className="px-5 pt-4 pb-5">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- vista previa del logo subido
            <img src={logoUrl} alt="" className="h-9 w-auto" />
          ) : (
            <span className="text-sm font-semibold opacity-70">Tu logo</span>
          )}
          <p className="mt-6 font-display text-4xl leading-[0.85]">{name || "Tu local"}</p>
          {tagline && (
            <p className="mt-2 text-sm" style={{ color: colors.primaryColor }}>
              {tagline}
            </p>
          )}
        </div>
        <div
          className="px-5 py-2 font-display text-lg whitespace-nowrap"
          style={{
            background: colors.secondaryColor,
            color: `oklch(from ${colors.secondaryColor} clamp(0.18, (0.62 - l) * 1000, 1) 0 0)`,
          }}
        >
          Café ✳ Brunch ✳ Pastelería ✳ Café
        </div>
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <span className="font-semibold">Flat White</span>
          <span
            className="rounded-full px-4 py-1.5 text-sm font-semibold"
            style={{
              background: colors.primaryColor,
              color: `oklch(from ${colors.primaryColor} clamp(0.18, (0.62 - l) * 1000, 1) 0 0)`,
            }}
          >
            Agregar
          </span>
        </div>
      </div>
    </figure>
  );
}

const MAX_SIDE = 512;
const MAX_BYTES = 380 * 1024;

/**
 * Achica la imagen en el navegador antes de subirla (512 px como máximo), así un logo de varios
 * megas queda en unos pocos kB. Mantiene la transparencia.
 */
async function shrink(file: File, side = MAX_SIDE): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  // WebP pesa menos; los navegadores que no lo generan devuelven PNG, que también sirve.
  const dataUrl = canvas.toDataURL("image/webp", 0.9);
  const bytes = Math.ceil((dataUrl.length - dataUrl.indexOf(",") - 1) * 0.75);
  return bytes > MAX_BYTES && side > 128 ? shrink(file, Math.round(side * 0.7)) : dataUrl;
}

function LogoField({
  localId,
  logoUrl,
  onChange,
}: {
  localId: string;
  logoUrl: string | null;
  onChange: (url: string | null) => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError(null);
    startTransition(async () => {
      try {
        const result = await uploadLogo(localId, await shrink(file));
        if (result.ok) onChange(result.local.branding?.logoUrl ?? null);
        else setError(result.error);
      } catch {
        setError("No pudimos leer esa imagen. Probá con un PNG o JPG.");
      }
    });
  }

  function remove() {
    startTransition(async () => {
      const result = await removeLogo(localId);
      if (result.ok) onChange(null);
      else setError(result.error);
    });
  }

  return (
    <div className="grid gap-2">
      <span id={`${id}-label`} className="text-sm font-semibold">
        Logo
      </span>
      <div className="flex flex-wrap items-center gap-4">
        <div className="grid size-24 place-items-center overflow-hidden rounded-2xl border bg-muted/50">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- el logo lo sube cada local
            <img src={logoUrl} alt="Logo actual" className="max-h-20 max-w-20 object-contain" />
          ) : (
            <ImageUp aria-hidden className="size-7 text-muted-foreground" />
          )}
        </div>
        <div className="grid gap-2">
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={upload}
            aria-labelledby={`${id}-label`}
            className="sr-only"
          />
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={pending}
            className="h-9 rounded-lg border px-4 text-sm font-semibold hover:border-primary disabled:opacity-60"
          >
            {pending ? "Subiendo…" : logoUrl ? "Cambiar logo" : "Subir logo"}
          </button>
          {logoUrl && (
            <button
              type="button"
              onClick={remove}
              disabled={pending}
              className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-destructive"
            >
              <Trash2 aria-hidden className="size-3.5" />
              Sacar logo
            </button>
          )}
        </div>
      </div>
      <p className={cn("text-sm", error ? "text-destructive" : "text-muted-foreground")}>
        {error ?? "PNG, JPG o WebP. Mejor con fondo transparente. Se guarda al subirlo."}
      </p>
    </div>
  );
}
