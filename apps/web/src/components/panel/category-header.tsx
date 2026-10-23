"use client";

import { useLayoutEffect, useState } from "react";
import { renameCategory } from "@/app/panel/actions";
import { ActionForm } from "@/components/panel/action-form";
import { HiddenFields } from "@/components/panel/hidden-fields";
import { SubmitButton } from "@/components/panel/submit-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Nombre de la categoría con edición en línea. */
export function CategoryHeader({
  name,
  localId,
  categoryId,
}: {
  name: string;
  localId: string;
  categoryId: string;
}) {
  const [editing, setEditing] = useState(false);
  // Next conserva la página al navegar; si se sale a mitad de una edición, al volver arranca cerrada.
  useLayoutEffect(() => () => setEditing(false), []);

  if (!editing) {
    return (
      <div className="flex items-center gap-2">
        <h2 className="font-display text-3xl leading-none">{name}</h2>
        <Button variant="ghost" size="xs" onClick={() => setEditing(true)}>
          Renombrar
        </Button>
      </div>
    );
  }

  return (
    <ActionForm
      aria-label={`Renombrar ${name}`}
      className="flex flex-wrap items-center gap-2"
      action={async (prev, formData) => {
        const state = await renameCategory(prev, formData);
        if (!state) setEditing(false);
        return state;
      }}
    >
      <HiddenFields values={{ localId, categoryId }} />
      <Input
        name="name"
        defaultValue={name}
        aria-label="Nombre de la categoría"
        required
        className="h-8 w-56"
        autoFocus
      />
      <SubmitButton size="sm">Guardar</SubmitButton>
      <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
        Cancelar
      </Button>
    </ActionForm>
  );
}
