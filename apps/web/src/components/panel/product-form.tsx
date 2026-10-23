"use client";

import { useActionState, useId } from "react";
import type { FormState } from "@/app/panel/actions";
import { FormError } from "@/components/panel/action-form";
import { SubmitButton } from "@/components/panel/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { moneyInputValue, selectionRule } from "@/lib/menu-format";
import type { Category, OptionGroup, Product } from "@/lib/types";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

const selectClass =
  "h-8 w-full rounded-lg border border-input bg-card px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export function ProductForm({
  action,
  categories,
  optionGroups,
  product,
  defaultCategoryId,
  submitLabel,
}: {
  action: Action;
  categories: Category[];
  optionGroups: OptionGroup[];
  product?: Product;
  defaultCategoryId?: string;
  submitLabel: string;
}) {
  const [state, formAction] = useActionState(action, null);
  // Ids únicos: Next deja montadas (ocultas) las páginas visitadas, y "Nuevo" y "Editar" no pueden compartir ids.
  const uid = useId();
  const idOf = (field: string) => `${uid}-${field}`;
  // Si la acción falló, se precarga lo que se envió; si no, lo que tiene el producto.
  const sent = state?.values;
  const value = (key: string, fallback: string) => sent?.[key]?.[0] ?? fallback;
  const fieldError = (key: string) => state?.fieldErrors?.[key];
  const selectedGroups =
    sent?.optionGroupIds ?? (sent ? [] : (product?.optionGroups.map((g) => g.id) ?? []));

  return (
    <form
      action={formAction}
      className="grid max-w-2xl gap-6 rounded-3xl border bg-card p-6 sm:p-8"
    >
      <Field id={idOf("name")} label="Nombre" error={fieldError("name")}>
        <Input
          id={idOf("name")}
          name="name"
          required
          maxLength={120}
          defaultValue={value("name", product?.name ?? "")}
        />
      </Field>

      <Field
        id={idOf("description")}
        label="Descripción"
        hint="Opcional. Se muestra en la carta."
        error={fieldError("description")}
      >
        <Textarea
          id={idOf("description")}
          name="description"
          maxLength={1000}
          defaultValue={value("description", product?.description ?? "")}
        />
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          id={idOf("price")}
          label="Precio"
          hint="Por ejemplo 9.500 o 9500,50"
          error={fieldError("price")}
        >
          <Input
            id={idOf("price")}
            name="price"
            required
            inputMode="decimal"
            placeholder="9.500"
            defaultValue={value("price", product ? moneyInputValue(product.price) : "")}
          />
        </Field>
        <Field
          id={idOf("stock")}
          label="Stock"
          hint="Vacío = no se controla"
          error={fieldError("stock")}
        >
          <Input
            id={idOf("stock")}
            name="stock"
            type="number"
            min={0}
            step={1}
            defaultValue={value("stock", product?.stock?.toString() ?? "")}
          />
        </Field>
      </div>

      <Field id={idOf("categoryId")} label="Categoría" error={fieldError("categoryId")}>
        <select
          id={idOf("categoryId")}
          name="categoryId"
          className={selectClass}
          defaultValue={value("categoryId", product?.categoryId ?? defaultCategoryId ?? "")}
        >
          <option value="">Sin categoría</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </Field>

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Grupos de opciones</legend>
        {optionGroups.length === 0 && (
          <p className="text-sm text-muted-foreground">
            Todavía no hay grupos. Se crean en la sección Opciones.
          </p>
        )}
        {optionGroups.map((group) => (
          <label
            key={group.id}
            className="flex cursor-pointer items-start gap-3 rounded-xl border bg-background/40 p-3 text-sm transition-colors hover:border-primary/40 has-checked:border-primary/60 has-checked:bg-primary/10"
          >
            <input
              type="checkbox"
              name="optionGroupIds"
              value={group.id}
              defaultChecked={selectedGroups.includes(group.id)}
              className="mt-0.5 size-4 accent-primary"
            />
            <span>
              <span className="font-medium">{group.name}</span>{" "}
              <span className="text-muted-foreground">
                ({selectionRule(group)}):{" "}
                {group.options.map((option) => option.name).join(", ") || "sin opciones"}
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      <label className="flex cursor-pointer items-center gap-3 rounded-xl border bg-background/40 p-3 text-sm has-checked:border-success/50 has-checked:bg-success/10">
        <input
          type="checkbox"
          name="available"
          defaultChecked={sent ? sent.available?.[0] === "on" : (product?.available ?? true)}
          className="size-4 accent-success"
        />
        <span>
          <span className="font-medium">Disponible para pedir</span>
          <span className="block text-xs text-muted-foreground">
            Si lo destildás, se oculta de la carta y el agente deja de ofrecerlo.
          </span>
        </span>
      </label>

      <FormError state={state} fieldDetails={false} />
      <div className="flex justify-end border-t pt-5">
        <SubmitButton size="lg" className="h-10 px-5">
          {submitLabel}
        </SubmitButton>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}
