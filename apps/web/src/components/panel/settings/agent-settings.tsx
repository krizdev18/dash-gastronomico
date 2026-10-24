"use client";

import { useId, useState } from "react";
import { updateLocal } from "@/app/panel/local-actions";
import type { Local } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useSave } from "./local-settings";
import { Field, fieldClass, SettingsSection, textareaClass } from "./settings-section";

const TONES = [
  "cálido, cercano, con voseo y breve",
  "profesional y amable, con voseo",
  "descontracturado y con humor, con voseo",
  "formal, con usted",
];

/** Lo que el agente de WhatsApp sabe del local y cómo habla. */
export function AgentSettings({ local }: { local: Local }) {
  const id = useId();
  const settings = local.agentSettings ?? {};
  const [values, setValues] = useState({
    name: settings.name ?? local.name,
    tone: settings.tone ?? TONES[0]!,
    address: settings.address ?? "",
    deliveryInfo: settings.deliveryInfo ?? "",
    closedMessage: settings.closedMessage ?? "",
  });
  const save = useSave();
  const set = (key: keyof typeof values) => (value: string) =>
    setValues({ ...values, [key]: value });

  return (
    <SettingsSection
      id="agente"
      title="Agente de WhatsApp"
      description="Cómo atiende y qué contesta. Los precios y horarios los saca de la carta y de acá: no los inventa."
      onSubmit={() => save.run(() => updateLocal(local.id, { agent: values }))}
      pending={save.pending}
      saved={save.saved}
      error={save.error}
    >
      <Field
        label="Nombre del agente"
        htmlFor={`${id}-name`}
        hint="Cómo se presenta. Puede ser el nombre del local."
      >
        <input
          id={`${id}-name`}
          maxLength={40}
          value={values.name}
          onChange={(event) => set("name")(event.target.value)}
          className={fieldClass}
        />
      </Field>
      <fieldset className="grid gap-2">
        <legend className="text-sm font-semibold">Tono</legend>
        <div className="flex flex-wrap gap-2">
          {TONES.map((tone) => (
            <button
              key={tone}
              type="button"
              aria-pressed={values.tone === tone}
              onClick={() => set("tone")(tone)}
              className={cn(
                "rounded-full border-2 px-3 py-1.5 text-sm",
                values.tone === tone ? "border-primary bg-accent font-semibold" : "border-border",
              )}
            >
              {tone}
            </button>
          ))}
        </div>
        <label htmlFor={`${id}-tone`} className="sr-only">
          Tono a medida
        </label>
        <input
          id={`${id}-tone`}
          maxLength={120}
          value={values.tone}
          onChange={(event) => set("tone")(event.target.value)}
          className={fieldClass}
        />
      </fieldset>
      <Field label="Dirección" htmlFor={`${id}-address`} hint="Para quien pasa a retirar.">
        <input
          id={`${id}-address`}
          maxLength={160}
          value={values.address}
          onChange={(event) => set("address")(event.target.value)}
          placeholder="Av. Corrientes 1234, Almagro"
          className={fieldClass}
        />
      </Field>
      <Field
        label="Envíos y retiro"
        htmlFor={`${id}-delivery`}
        hint="Zonas, costo, mínimo, tiempos… lo que el agente tiene que saber."
      >
        <textarea
          id={`${id}-delivery`}
          rows={3}
          maxLength={400}
          value={values.deliveryInfo}
          onChange={(event) => set("deliveryInfo")(event.target.value)}
          placeholder="Envíos en Almagro y Caballito ($1.500). Gratis desde $25.000. Demora 40 min."
          className={textareaClass}
        />
      </Field>
      <Field
        label="Mensaje fuera de horario"
        htmlFor={`${id}-closed`}
        hint="Lo que responde cuando el local está cerrado."
      >
        <textarea
          id={`${id}-closed`}
          rows={2}
          maxLength={300}
          value={values.closedMessage}
          onChange={(event) => set("closedMessage")(event.target.value)}
          placeholder="¡Hola! Ahora estamos cerrados. Abrimos de martes a domingo de 19 a 24."
          className={textareaClass}
        />
      </Field>
    </SettingsSection>
  );
}
