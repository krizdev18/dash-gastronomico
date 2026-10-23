"use client";

import { Minus, Plus, X } from "lucide-react";
import { useId, useState } from "react";
import { missingGroups, unitCents } from "@/lib/carta";
import { formatMoney, selectionRule } from "@/lib/menu-format";
import type { PublicProduct } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useCart } from "./cart";
import { Sheet, SheetClose } from "./sheet";

/** Ficha de un producto: opciones, cantidad y nota para la cocina. */
export function ProductSheet({
  product,
  open,
  onOpenChange,
}: {
  product: PublicProduct | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={product?.name ?? "Producto"}
      description={product?.description ?? undefined}
    >
      {/* key: cada producto arranca con su ficha limpia. */}
      {product && (
        <ProductForm key={product.id} product={product} onDone={() => onOpenChange(false)} />
      )}
    </Sheet>
  );
}

function ProductForm({ product, onDone }: { product: PublicProduct; onDone: () => void }) {
  const { store } = useCart();
  const id = useId();
  const [chosen, setChosen] = useState<Record<string, string[]>>({});
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState("");

  const optionIds = Object.values(chosen).flat();
  const missing = missingGroups(product, optionIds);
  const lineCents = unitCents(product, optionIds) * quantity;

  function toggle(group: PublicProduct["optionGroups"][number], optionId: string) {
    setChosen((current) => {
      const selected = current[group.id] ?? [];
      if (group.maxSelect === 1) return { ...current, [group.id]: [optionId] };
      return {
        ...current,
        [group.id]: selected.includes(optionId)
          ? selected.filter((candidate) => candidate !== optionId)
          : [...selected, optionId],
      };
    });
  }

  function add() {
    const names = product.optionGroups
      .flatMap((group) => group.options)
      .filter((option) => optionIds.includes(option.id))
      .map((option) => option.name);
    store.add({
      productId: product.id,
      name: product.name,
      quantity,
      optionIds,
      optionNames: names,
      unitCents: unitCents(product, optionIds),
      notes: notes.trim() || undefined,
    });
    onDone();
  }

  return (
    <div className="flex min-h-0 flex-col overflow-hidden rounded-t-3xl bg-card shadow-2xl">
      <div className="min-h-0 overflow-y-auto overscroll-contain px-6 pt-3 pb-6">
        <div aria-hidden className="mx-auto mb-5 h-1.5 w-12 rounded-full bg-border" />
        <div className="flex items-start justify-between gap-4">
          <h2 className="font-display text-4xl leading-[0.95]">{product.name}</h2>
          <SheetClose
            aria-label="Cerrar"
            className="-mr-2 grid size-10 shrink-0 place-items-center rounded-full hover:bg-muted"
          >
            <X className="size-5" />
          </SheetClose>
        </div>
        {product.description && (
          <p className="mt-3 text-pretty text-muted-foreground">{product.description}</p>
        )}
        <p className="mt-3 font-mono text-lg tabular-nums">{formatMoney(product.price)}</p>

        {product.optionGroups.map((group) => {
          const selected = chosen[group.id] ?? [];
          const single = group.maxSelect === 1;
          const full = !single && selected.length >= group.maxSelect;
          const pending = missing.includes(group);
          return (
            <fieldset key={group.id} className="mt-7">
              <legend className="flex w-full items-baseline justify-between gap-3">
                <span className="text-lg font-semibold">{group.name}</span>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                    pending
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {group.minSelect > 0 && !pending ? "Listo" : selectionRule(group)}
                </span>
              </legend>
              <div className="mt-3 grid gap-2">
                {group.options.map((option) => {
                  const checked = selected.includes(option.id);
                  const delta = Number(option.priceDelta);
                  return (
                    <label
                      key={option.id}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 transition-colors",
                        checked ? "border-primary bg-accent" : "border-border hover:border-input",
                        full && !checked && "cursor-not-allowed opacity-50",
                      )}
                    >
                      <input
                        type={single ? "radio" : "checkbox"}
                        name={`${id}-${group.id}`}
                        checked={checked}
                        disabled={full && !checked}
                        onChange={() => toggle(group, option.id)}
                        className="size-5 accent-[var(--primary)]"
                      />
                      <span className="flex-1 font-medium">{option.name}</span>
                      {delta !== 0 && (
                        <span className="font-mono text-sm text-muted-foreground tabular-nums">
                          {delta > 0 ? "+" : "−"}
                          {formatMoney(Math.abs(delta))}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          );
        })}

        <label htmlFor={`${id}-notes`} className="mt-7 block text-lg font-semibold">
          ¿Alguna aclaración?
        </label>
        <textarea
          id={`${id}-notes`}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          maxLength={200}
          rows={2}
          placeholder="Sin azúcar, bien caliente…"
          className="mt-2 w-full resize-none rounded-2xl border-2 border-border bg-background px-4 py-3 outline-none placeholder:text-muted-foreground focus:border-primary"
        />
      </div>

      <div className="flex items-center gap-3 border-t bg-card px-6 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center rounded-full border-2 border-border">
          <button
            type="button"
            aria-label="Uno menos"
            disabled={quantity <= 1}
            onClick={() => setQuantity((q) => q - 1)}
            className="grid size-11 place-items-center rounded-full disabled:opacity-30"
          >
            <Minus className="size-4" />
          </button>
          <output aria-label="Cantidad" className="w-6 text-center font-mono text-lg tabular-nums">
            {quantity}
          </output>
          <button
            type="button"
            aria-label="Uno más"
            disabled={quantity >= 99}
            onClick={() => setQuantity((q) => q + 1)}
            className="grid size-11 place-items-center rounded-full disabled:opacity-30"
          >
            <Plus className="size-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={add}
          disabled={missing.length > 0}
          className="flex h-13 flex-1 items-center justify-between gap-3 rounded-full bg-primary px-6 font-semibold text-primary-foreground transition-transform active:scale-[0.98] disabled:bg-muted disabled:text-muted-foreground"
        >
          {missing.length > 0 ? (
            <span className="mx-auto">Elegí {missing[0]!.name.toLowerCase()}</span>
          ) : (
            <>
              <span>Agregar</span>
              <span className="font-mono tabular-nums">{formatMoney(lineCents / 100)}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
