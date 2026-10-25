"use client";

import { Bike, Minus, Plus, Search, Store, UtensilsCrossed } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useId, useState, useTransition } from "react";
import { createPanelOrder, searchCustomers } from "@/app/panel/actions";
import { CartProvider, useCart } from "@/components/carta/cart";
import { ProductSheet } from "@/components/carta/product-sheet";
import { SheetHost } from "@/components/carta/sheet";
import { unitCents } from "@/lib/carta";
import { formatMoney } from "@/lib/menu-format";
import type { CustomerMatch, PublicMenu, PublicProduct } from "@/lib/types";
import { cn } from "@/lib/utils";

type OrderType = "DELIVERY" | "TAKEAWAY" | "DINE_IN";
/** Mesa del salón para anotar el pedido. */
export type TableChoice = { id: string; name: string; area: string; occupied: boolean };

const TYPE = {
  DELIVERY: { label: "Envío", icon: Bike },
  TAKEAWAY: { label: "Retiro", icon: Store },
  DINE_IN: { label: "Mesa", icon: UtensilsCrossed },
} as const;

/**
 * Cargar un pedido desde el panel (teléfono o mostrador): a la izquierda la carta, a la derecha la
 * comanda. Usa la misma ficha de opciones que la carta online, así las reglas son las mismas.
 * El borrador se guarda en el navegador: si se recarga la página, no se pierde.
 */
export function NewOrder({
  localId,
  menu,
  types,
  tables = [],
  initialTableId,
}: {
  localId: string;
  menu: PublicMenu;
  types: OrderType[];
  tables?: TableChoice[];
  /** Si se llegó desde una mesa, el pedido ya va para ella. */
  initialTableId?: string;
}) {
  return (
    <SheetHost className="grid items-start gap-6 lg:grid-cols-[1fr_24rem]">
      <CartProvider slug={`panel-${localId}`}>
        <MenuPicker menu={menu} />
        <OrderPanel
          localId={localId}
          types={types}
          tables={tables}
          initialTableId={initialTableId}
        />
      </CartProvider>
    </SheetHost>
  );
}

function MenuPicker({ menu }: { menu: PublicMenu }) {
  const { lines, store } = useCart();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<number | null>(null);
  const [selected, setSelected] = useState<PublicProduct | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const searchId = useId();

  const inCart = new Map<string, number>();
  for (const line of lines)
    inCart.set(line.productId, (inCart.get(line.productId) ?? 0) + line.quantity);
  const text = query.trim().toLowerCase();
  const sections = menu.categories
    .map((section, index) => ({
      ...section,
      index,
      products: section.products.filter((product) => product.name.toLowerCase().includes(text)),
    }))
    .filter(
      (section) => section.products.length > 0 && (category === null || category === section.index),
    );

  function pick(product: PublicProduct) {
    if (product.optionGroups.length > 0) {
      setSelected(product);
      setSheetOpen(true);
      return;
    }
    store.add({
      productId: product.id,
      name: product.name,
      quantity: 1,
      optionIds: [],
      optionNames: [],
      unitCents: unitCents(product, []),
    });
  }

  return (
    <section aria-label="Carta" className="grid gap-4">
      <div className="relative">
        <Search
          aria-hidden
          className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <label htmlFor={searchId} className="sr-only">
          Buscar en la carta
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar en la carta…"
          className="h-11 w-full rounded-xl border bg-card pr-3 pl-9 outline-none focus:border-primary"
        />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {[
          { name: "Todo", index: null },
          ...menu.categories.map((c, index) => ({ name: c.name, index })),
        ].map((chip) => (
          <button
            key={chip.name}
            type="button"
            aria-pressed={category === chip.index}
            onClick={() => setCategory(chip.index)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
              category === chip.index
                ? "border-foreground bg-foreground text-background"
                : "bg-card hover:bg-muted",
            )}
          >
            {chip.name}
          </button>
        ))}
      </div>

      {sections.length === 0 && (
        <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
          No hay productos que coincidan con “{query}”.
        </p>
      )}
      {sections.map((section) => (
        <div key={section.name} className="grid gap-2">
          <h2 className="text-sm font-semibold tracking-[0.08em] text-muted-foreground uppercase">
            {section.name}
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {section.products.map((product) => {
              const count = inCart.get(product.id) ?? 0;
              return (
                <li key={product.id}>
                  <button
                    type="button"
                    onClick={() => pick(product)}
                    aria-label={`Agregar ${product.name}`}
                    className={cn(
                      "flex h-full w-full flex-col gap-1 rounded-xl border bg-card p-3 text-left transition-colors hover:border-primary active:scale-[0.99]",
                      count > 0 && "border-primary",
                    )}
                  >
                    <span className="flex items-start justify-between gap-2">
                      <span className="font-semibold leading-tight">{product.name}</span>
                      {count > 0 && (
                        <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground tabular-nums">
                          ×{count}
                        </span>
                      )}
                    </span>
                    <span className="mt-auto flex items-baseline justify-between gap-2 text-sm">
                      <span className="tabular-nums">{formatMoney(product.price)}</span>
                      {product.optionGroups.length > 0 && (
                        <span className="text-xs text-muted-foreground">con opciones</span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
      <ProductSheet product={selected} open={sheetOpen} onOpenChange={setSheetOpen} />
    </section>
  );
}

function OrderPanel({
  localId,
  types,
  tables,
  initialTableId,
}: {
  localId: string;
  types: OrderType[];
  tables: TableChoice[];
  initialTableId?: string;
}) {
  const cart = useCart();
  const router = useRouter();
  const id = useId();
  const [type, setType] = useState<OrderType>(
    initialTableId ? "DINE_IN" : (types[0] ?? "TAKEAWAY"),
  );
  const [tableId, setTableId] = useState(initialTableId ?? "");
  const withTable = type === "DINE_IN" && tables.length > 0;
  const [customer, setCustomer] = useState({ name: "", phone: "", address: "" });
  const [notes, setNotes] = useState("");
  const [sendToKitchen, setSendToKitchen] = useState(true);
  const [matches, setMatches] = useState<CustomerMatch[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  // Mientras se escribe el teléfono (o el nombre), se buscan clientes que ya pidieron.
  const query = customer.phone.replace(/\D/g, "").length >= 3 ? customer.phone : customer.name;
  useEffect(() => {
    if (query.trim().length < 2) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const found = await searchCustomers(localId, query);
      if (!cancelled) setMatches(found);
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [localId, query]);
  // Sin el cliente ya elegido (su teléfono ya está escrito).
  const typedPhone = customer.phone.replace(/\D/g, "");
  const suggestions =
    query.trim().length < 2 ? [] : matches.filter((match) => match.phone !== typedPhone);

  function choose(match: CustomerMatch) {
    setCustomer({
      name: match.name ?? customer.name,
      phone: `+${match.phone}`,
      address: match.address ?? customer.address,
    });
    setMatches([]);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await createPanelOrder(localId, {
        type,
        ...customer,
        notes,
        sendToKitchen,
        tableId: withTable && tableId ? tableId : undefined,
        items: cart.lines.map((line) => ({
          productId: line.productId,
          quantity: line.quantity,
          optionIds: line.optionIds,
          notes: line.notes,
        })),
      });
      if (!result.ok) {
        setError(result.error);
        setFieldErrors(result.fieldErrors);
        return;
      }
      cart.store.clear();
      // Pedido de una mesa: se vuelve a la mesa, que muestra la cuenta con lo nuevo.
      router.push(
        withTable && tableId ? `/panel/${localId}/mesas/${tableId}` : `/panel/${localId}/pedidos`,
      );
    });
  }

  // Las mesas agrupadas por sector, para el selector.
  const areas = [...new Set(tables.map((table) => table.area))];

  const field =
    "mt-1 h-10 w-full rounded-lg border bg-background px-3 outline-none focus:border-primary aria-invalid:border-destructive";

  return (
    <form
      onSubmit={submit}
      aria-label="Nuevo pedido"
      className="grid gap-5 rounded-2xl border bg-card p-5 lg:sticky lg:top-24"
    >
      <fieldset>
        <legend className="text-sm font-semibold">¿Cómo es el pedido?</legend>
        <div className="mt-2 grid grid-flow-col gap-2">
          {types.map((option) => {
            const { label, icon: Icon } = TYPE[option];
            return (
              <label
                key={option}
                className={cn(
                  "flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border-2 py-2 text-sm font-semibold has-focus-visible:ring-2 has-focus-visible:ring-ring",
                  type === option ? "border-primary bg-accent" : "border-border",
                )}
              >
                <input
                  type="radio"
                  name={`${id}-type`}
                  checked={type === option}
                  onChange={() => setType(option)}
                  className="sr-only"
                />
                <Icon aria-hidden className="size-4" />
                {label}
              </label>
            );
          })}
        </div>
      </fieldset>

      {withTable && (
        <div>
          <label htmlFor={`${id}-table`} className="text-sm font-semibold">
            Mesa
          </label>
          <select
            id={`${id}-table`}
            value={tableId}
            onChange={(event) => setTableId(event.target.value)}
            aria-invalid={!!fieldErrors.tableId || undefined}
            className={field}
          >
            <option value="">Sin mesa (en la barra o al paso)</option>
            {areas.map((area) => (
              <optgroup key={area} label={area}>
                {tables
                  .filter((table) => table.area === area)
                  .map((table) => (
                    <option key={table.id} value={table.id}>
                      Mesa {table.name}
                      {table.occupied ? " · ocupada" : " · libre"}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
          {fieldErrors.tableId ? (
            <p className="mt-1 text-sm text-destructive">{fieldErrors.tableId}</p>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">
              Se suma a la cuenta de la mesa. Si estaba libre, queda ocupada.
            </p>
          )}
        </div>
      )}

      <div className="grid gap-3">
        <div>
          <label htmlFor={`${id}-phone`} className="text-sm font-semibold">
            Teléfono{" "}
            {type !== "DELIVERY" && (
              <span className="font-normal text-muted-foreground">(opcional)</span>
            )}
          </label>
          <input
            id={`${id}-phone`}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="11 5555 1234"
            value={customer.phone}
            onChange={(event) => setCustomer({ ...customer, phone: event.target.value })}
            aria-invalid={!!fieldErrors.phone || undefined}
            className={field}
          />
          {fieldErrors.phone && (
            <p className="mt-1 text-sm text-destructive">{fieldErrors.phone}</p>
          )}
        </div>
        <div>
          <label htmlFor={`${id}-name`} className="text-sm font-semibold">
            Nombre
          </label>
          <input
            id={`${id}-name`}
            autoComplete="off"
            value={customer.name}
            onChange={(event) => setCustomer({ ...customer, name: event.target.value })}
            className={field}
          />
        </div>
        {suggestions.length > 0 && (
          <div className="rounded-lg border bg-muted/40 p-2">
            <p className="px-1 pb-1 text-xs font-medium text-muted-foreground">Ya pidieron antes</p>
            <ul className="grid gap-1">
              {suggestions.map((match) => (
                <li key={match.id}>
                  <button
                    type="button"
                    onClick={() => choose(match)}
                    className="flex w-full items-baseline justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-card"
                  >
                    <span className="font-medium">{match.name ?? "Sin nombre"}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      +{match.phone} · {match.orders} {match.orders === 1 ? "pedido" : "pedidos"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {type === "DELIVERY" && (
          <div>
            <label htmlFor={`${id}-address`} className="text-sm font-semibold">
              Dirección
            </label>
            <input
              id={`${id}-address`}
              value={customer.address}
              onChange={(event) => setCustomer({ ...customer, address: event.target.value })}
              aria-invalid={!!fieldErrors.address || undefined}
              className={field}
            />
            {fieldErrors.address && (
              <p className="mt-1 text-sm text-destructive">{fieldErrors.address}</p>
            )}
          </div>
        )}
      </div>

      <div className="border-t pt-4">
        <h2 className="text-sm font-semibold">Comanda</h2>
        {cart.lines.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Tocá productos de la carta para sumarlos.
          </p>
        ) : (
          <ul className="mt-2 grid gap-3 font-mono text-sm">
            {cart.lines.map((line) => (
              <li key={line.key} aria-label={`${line.quantity} ${line.name}`}>
                <div className="flex items-baseline gap-2">
                  <span className="font-semibold">
                    {line.quantity}× {line.name}
                  </span>
                  <span aria-hidden className="menu-leader" />
                  <span className="tabular-nums">
                    {formatMoney((line.unitCents * line.quantity) / 100)}
                  </span>
                </div>
                {line.optionNames.length > 0 && (
                  <p className="text-muted-foreground">+ {line.optionNames.join(" · ")}</p>
                )}
                {line.notes && <p className="text-muted-foreground italic">“{line.notes}”</p>}
                <div className="mt-1 flex items-center gap-1 font-sans">
                  <button
                    type="button"
                    aria-label={`Uno menos de ${line.name}`}
                    onClick={() => cart.store.setQuantity(line.key, line.quantity - 1)}
                    className="grid size-7 place-items-center rounded-full border hover:border-primary"
                  >
                    <Minus className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Uno más de ${line.name}`}
                    onClick={() => cart.store.setQuantity(line.key, line.quantity + 1)}
                    className="grid size-7 place-items-center rounded-full border hover:border-primary"
                  >
                    <Plus className="size-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <label htmlFor={`${id}-notes`} className="text-sm font-semibold">
          Nota <span className="font-normal text-muted-foreground">(opcional)</span>
        </label>
        <input
          id={`${id}-notes`}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          maxLength={300}
          placeholder={
            withTable
              ? "Para compartir, sin sal…"
              : type === "DINE_IN"
                ? "Mesa 4…"
                : "Tocar timbre, pasa a las 18…"
          }
          className={field}
        />
      </div>

      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={sendToKitchen}
          onChange={(event) => setSendToKitchen(event.target.checked)}
          className="mt-0.5 size-4 accent-primary"
        />
        <span>
          <span className="font-semibold">Mandar directo a la cocina</span>
          <span className="block text-muted-foreground">
            Entra en “En preparación”. Sin tildar, queda en “Pendiente”.
          </span>
        </span>
      </label>

      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="flex items-end justify-between border-t pt-4">
        <span className="text-sm text-muted-foreground">Total</span>
        <span className="font-display text-3xl leading-none tabular-nums">
          {formatMoney(cart.totalCents / 100)}
        </span>
      </div>
      <button
        type="submit"
        disabled={pending || cart.lines.length === 0}
        className="h-12 rounded-xl bg-primary font-semibold text-primary-foreground transition-transform active:scale-[0.99] disabled:opacity-50"
      >
        {pending ? "Cargando…" : "Cargar pedido"}
      </button>
    </form>
  );
}
