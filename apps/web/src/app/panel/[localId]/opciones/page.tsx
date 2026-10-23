import { Suspense } from "react";
import {
  addOption,
  createOptionGroup,
  deleteOption,
  deleteOptionGroup,
  setOptionAvailable,
  updateOptionGroup,
} from "@/app/panel/actions";
import { ActionForm } from "@/components/panel/action-form";
import { HiddenFields } from "@/components/panel/hidden-fields";
import { PageHeader } from "@/components/panel/page-header";
import { SubmitButton } from "@/components/panel/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiGet } from "@/lib/api";
import { formatMoney, selectionRule } from "@/lib/menu-format";
import type { Option, OptionGroup } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function OpcionesPage({ params }: PageProps<"/panel/[localId]/opciones">) {
  return (
    <div className="grid gap-10">
      <PageHeader
        eyebrow="Opciones"
        title="Tamaños, gustos"
        accent="y extras."
        description="Se definen una vez y se asignan a los productos que los usan. El agente respeta los mínimos y máximos de cada grupo."
      />
      <Suspense
        fallback={
          <div className="grid gap-4 lg:grid-cols-2">
            {[0, 1].map((i) => (
              <div key={i} className="h-64 animate-pulse rounded-3xl bg-muted" />
            ))}
          </div>
        }
      >
        <Opciones params={params} />
      </Suspense>
    </div>
  );
}

async function Opciones({ params }: { params: Promise<{ localId: string }> }) {
  const { localId } = await params;
  const groups = await apiGet<OptionGroup[]>(`/locals/${localId}/option-groups`);

  return (
    <>
      <section className="grid gap-4 rounded-3xl border border-dashed p-6">
        <h2 className="font-display text-3xl leading-none">Nuevo grupo</h2>
        <ActionForm
          aria-label="Nuevo grupo de opciones"
          action={createOptionGroup.bind(null, localId)}
          className="flex flex-wrap items-end gap-3"
        >
          <GroupFields />
          <SubmitButton className="h-9">Crear grupo</SubmitButton>
        </ActionForm>
      </section>

      {groups.length === 0 && (
        <p className="text-muted-foreground">Todavía no hay grupos de opciones.</p>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-2">
        {groups.map((group) => (
          <section
            key={group.id}
            aria-label={`Grupo ${group.name}`}
            className="grid gap-5 rounded-3xl border bg-card p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-display text-3xl leading-none">{group.name}</h2>
              <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-primary-ink">
                {selectionRule(group)}
              </span>
            </div>

            <ul className="grid gap-2">
              {group.options.map((option) => (
                <OptionRow key={option.id} localId={localId} groupId={group.id} option={option} />
              ))}
              {group.options.length === 0 && (
                <li className="text-sm text-muted-foreground">Sin opciones.</li>
              )}
            </ul>

            <ActionForm
              aria-label={`Agregar opción a ${group.name}`}
              action={addOption}
              className="flex flex-wrap items-center gap-2"
            >
              <HiddenFields values={{ localId, groupId: group.id }} />
              <Input
                name="name"
                placeholder="Nueva opción"
                aria-label="Nombre de la opción"
                required
                className="h-9 min-w-0 flex-1"
              />
              <Input
                name="priceDelta"
                placeholder="Suma al precio (ej. 1.500)"
                aria-label="Cuánto suma al precio"
                inputMode="decimal"
                className="h-9 w-48"
              />
              <SubmitButton variant="outline" className="h-9">
                Agregar opción
              </SubmitButton>
            </ActionForm>

            <details className="group/details border-t pt-4 text-sm">
              <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                Editar grupo
              </summary>
              <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
                <ActionForm
                  aria-label={`Editar grupo ${group.name}`}
                  action={updateOptionGroup}
                  className="flex flex-wrap items-end gap-3"
                >
                  <HiddenFields values={{ localId, groupId: group.id }} />
                  <GroupFields group={group} />
                  <SubmitButton variant="outline" className="h-9">
                    Guardar
                  </SubmitButton>
                </ActionForm>
                <form action={deleteOptionGroup}>
                  <HiddenFields values={{ localId, groupId: group.id }} />
                  <SubmitButton
                    variant="destructive"
                    className="h-9"
                    confirm={`¿Borrar el grupo "${group.name}"? Se quita de todos los productos que lo usan.`}
                  >
                    Borrar grupo
                  </SubmitButton>
                </form>
              </div>
            </details>
          </section>
        ))}
      </div>
    </>
  );
}

function OptionRow({
  localId,
  groupId,
  option,
}: {
  localId: string;
  groupId: string;
  option: Option;
}) {
  const delta = Number(option.priceDelta);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border bg-background/40 px-3 py-2">
      <span
        aria-hidden
        className={cn("size-2 rounded-full", option.available ? "bg-success" : "bg-destructive")}
      />
      <span className={cn("flex-1", !option.available && "text-muted-foreground line-through")}>
        {option.name}
      </span>
      {!option.available && <span className="text-xs text-destructive">No disponible</span>}
      <span className="text-sm text-muted-foreground tabular-nums">
        {delta === 0 ? "Sin costo" : `${delta > 0 ? "+" : ""}${formatMoney(option.priceDelta)}`}
      </span>
      <form action={setOptionAvailable}>
        <HiddenFields
          values={{ localId, groupId, optionId: option.id, available: !option.available }}
        />
        <SubmitButton variant="outline" size="xs">
          {option.available ? "Desactivar" : "Activar"}
        </SubmitButton>
      </form>
      <form action={deleteOption}>
        <HiddenFields values={{ localId, groupId, optionId: option.id }} />
        <SubmitButton
          variant="ghost"
          size="xs"
          className="text-muted-foreground hover:text-destructive"
          confirm={`¿Borrar la opción "${option.name}"?`}
        >
          Borrar
        </SubmitButton>
      </form>
    </li>
  );
}

/** Campos de un grupo. Los ids se prefijan para que no choquen entre los formularios de la página. */
function GroupFields({ group }: { group?: OptionGroup }) {
  const prefix = group?.id ?? "new";
  return (
    <>
      <div className="grid gap-1.5">
        <Label htmlFor={`${prefix}-name`}>Nombre del grupo</Label>
        <Input
          id={`${prefix}-name`}
          name="name"
          required
          defaultValue={group?.name}
          placeholder="Tamaño"
          className="h-9 w-48"
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${prefix}-min`}>Mínimo</Label>
        <Input
          id={`${prefix}-min`}
          name="minSelect"
          type="number"
          min={0}
          required
          defaultValue={group?.minSelect ?? 0}
          className="h-9 w-20"
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${prefix}-max`}>Máximo</Label>
        <Input
          id={`${prefix}-max`}
          name="maxSelect"
          type="number"
          min={1}
          required
          defaultValue={group?.maxSelect ?? 1}
          className="h-9 w-20"
        />
      </div>
    </>
  );
}
