"use client";

import { ArrowRight, Bike, Minus, Plus, Store, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useId, useState, useTransition } from "react";
import { placeOrder } from "@/app/carta/actions";
import { formatMoney } from "@/lib/menu-format";
import { cn } from "@/lib/utils";
import { type CartLine, useCart } from "./cart";
import { Sheet, SheetClose } from "./sheet";

type OrderType = "DELIVERY" | "TAKEAWAY";
type Customer = { name: string; phone: string; address: string };

const customerKey = (slug: string) => `apunto:cliente:${slug}`;
function savedCustomer(slug: string): Customer {
  try {
    return {
      name: "",
      phone: "",
      address: "",
      ...JSON.parse(localStorage.getItem(customerKey(slug)) ?? "{}"),
    };
  } catch {
    return { name: "", phone: "", address: "" };
  }
}

/**
 * El pedido como una comanda de papel: una tira asoma abajo de la carta y crece con cada cosa que
 * se agrega. Al abrirla se ve el ticket entero y se confirma; ese mismo ticket es el que llega a la
 * cocina (el tablero del panel).
 */
export function Ticket({
  slug,
  localName,
  orderTypes,
}: {
  slug: string;
  localName: string;
  orderTypes: OrderType[];
}) {
  const cart = useCart();
  const [open, setOpen] = useState(false);
  if (cart.count === 0 && !open) return null;
  const last = cart.lines.find((line) => line.key === cart.lastKey) ?? cart.lines.at(-1);

  return (
    <>
      {/* Con el ticket abierto, la tira se esconde: si no, asoma por el troquelado. */}
      <div hidden={open} className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3">
        <button
          type="button"
          onClick={() => setOpen(true)}
          // Cambia con cada agregado: reinicia el saltito.
          key={cart.printed}
          className={cn(
            "pointer-events-auto mx-auto block w-full max-w-md text-left drop-shadow-[0_-6px_24px_rgb(0_0_0/0.18)]",
            cart.printed > 0 && "animate-ticket-bump",
          )}
        >
          <span className="ticket-paper-top block bg-card px-5 pt-5 pb-[max(0.9rem,env(safe-area-inset-bottom))] font-mono">
            <span className="flex justify-between text-[0.7rem] tracking-[0.2em] text-muted-foreground uppercase">
              <span>Tu comanda</span>
              <span>
                {cart.count} {cart.count === 1 ? "cosa" : "cosas"}
              </span>
            </span>
            <span className="mt-1 flex items-end justify-between gap-4">
              <span key={cart.lastKey} className="animate-ticket-print truncate text-sm">
                {last && `${last.quantity}× ${last.name}`}
              </span>
              <span className="font-display text-2xl tabular-nums">
                {formatMoney(cart.totalCents / 100)}
              </span>
            </span>
            <span className="mt-3 flex items-center justify-center gap-2 rounded-full bg-primary py-3 font-sans font-semibold text-primary-foreground">
              Ver el ticket y pedir <ArrowRight aria-hidden className="size-4" />
            </span>
          </span>
        </button>
      </div>

      <Sheet open={open} onOpenChange={setOpen} title="Tu comanda" className="max-w-md">
        <FullTicket
          slug={slug}
          localName={localName}
          orderTypes={orderTypes}
          lines={cart.lines}
          totalCents={cart.totalCents}
        />
      </Sheet>
    </>
  );
}

function FullTicket({
  slug,
  localName,
  orderTypes,
  lines,
  totalCents,
}: {
  slug: string;
  localName: string;
  orderTypes: OrderType[];
  lines: CartLine[];
  totalCents: number;
}) {
  const { store } = useCart();
  const router = useRouter();
  const id = useId();
  const [customer, setCustomer] = useState(() => savedCustomer(slug));
  const [type, setType] = useState<OrderType>(orderTypes[0] ?? "TAKEAWAY");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();
  const now = useState(() => new Date())[0];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await placeOrder(slug, {
        type,
        name: customer.name,
        phone: customer.phone,
        address: customer.address,
        notes,
        items: lines.map((line) => ({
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
      try {
        localStorage.setItem(customerKey(slug), JSON.stringify(customer));
      } catch {
        // Sin almacenamiento: la próxima vez se completa de nuevo.
      }
      // El ticket se corta y sale para la cocina; después, al seguimiento.
      setSent(true);
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      await new Promise((resolve) => setTimeout(resolve, reduced ? 0 : 650));
      router.push(`/carta/${slug}/pedido/${result.trackingCode}`);
      store.clear();
    });
  }

  if (lines.length === 0 && !sent) {
    return (
      <div className="rounded-t-3xl bg-card px-6 py-10 text-center">
        <p className="font-display text-3xl">Tu comanda está vacía.</p>
        <SheetClose className="mt-6 rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground">
          Volver a la carta
        </SheetClose>
      </div>
    );
  }

  const field =
    "mt-1.5 w-full rounded-xl border-2 border-border bg-background px-4 py-3 font-sans text-base outline-none placeholder:text-muted-foreground focus:border-primary aria-invalid:border-destructive";

  return (
    <div className="min-h-0 overflow-y-auto overscroll-contain px-3 pt-6 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <form
        onSubmit={submit}
        aria-label="Tu comanda"
        className={cn(
          "ticket-paper relative bg-card px-6 py-10 font-mono text-sm drop-shadow-xl",
          sent && "animate-ticket-tear",
        )}
      >
        <SheetClose
          aria-label="Cerrar"
          className="absolute top-5 right-4 grid size-10 place-items-center rounded-full font-sans hover:bg-muted"
        >
          <X className="size-5" />
        </SheetClose>

        <header className="text-center">
          <p className="text-[0.7rem] tracking-[0.3em] text-muted-foreground uppercase">Comanda</p>
          <p className="mt-1 font-display text-3xl leading-none">{localName}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            {now.toLocaleDateString("es-AR")} ·{" "}
            {now.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}
          </p>
        </header>

        <Rule />
        <ul className="grid gap-4">
          {lines.map((line) => (
            <li key={line.key}>
              <div className="flex items-baseline gap-2">
                <span className="font-semibold uppercase">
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
              <div className="mt-1.5 flex items-center gap-1 font-sans">
                <QuantityButton
                  label={`Uno menos de ${line.name}`}
                  onClick={() => store.setQuantity(line.key, line.quantity - 1)}
                >
                  <Minus className="size-3.5" />
                </QuantityButton>
                <QuantityButton
                  label={`Uno más de ${line.name}`}
                  onClick={() => store.setQuantity(line.key, line.quantity + 1)}
                >
                  <Plus className="size-3.5" />
                </QuantityButton>
                <button
                  type="button"
                  onClick={() => store.setQuantity(line.key, 0)}
                  className="ml-1 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                >
                  Sacar
                </button>
              </div>
            </li>
          ))}
        </ul>
        <Rule />
        <div className="flex items-end justify-between">
          <span className="text-xs tracking-[0.2em] uppercase">Total</span>
          <span className="font-display text-4xl leading-none tabular-nums">
            {formatMoney(totalCents / 100)}
          </span>
        </div>
        <Rule />

        <fieldset className="font-sans">
          <legend className="text-xs tracking-[0.2em] text-muted-foreground uppercase font-mono">
            ¿Cómo lo querés?
          </legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {orderTypes.map((option) => (
              <label
                key={option}
                className={cn(
                  "flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 py-3 font-semibold transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring",
                  type === option ? "border-primary bg-accent" : "border-border",
                  orderTypes.length === 1 && "col-span-2",
                )}
              >
                <input
                  type="radio"
                  name={`${id}-type`}
                  value={option}
                  checked={type === option}
                  onChange={() => setType(option)}
                  className="sr-only"
                />
                {option === "DELIVERY" ? (
                  <Bike aria-hidden className="size-4" />
                ) : (
                  <Store aria-hidden className="size-4" />
                )}
                {option === "DELIVERY" ? "Envío" : "Retiro"}
              </label>
            ))}
          </div>

          <div className="mt-5 grid gap-4">
            <Field label="Tu nombre" error={fieldErrors.name} htmlFor={`${id}-name`}>
              <input
                id={`${id}-name`}
                required
                autoComplete="given-name"
                value={customer.name}
                onChange={(event) => setCustomer({ ...customer, name: event.target.value })}
                aria-invalid={!!fieldErrors.name || undefined}
                className={field}
              />
            </Field>
            <Field
              label="Tu WhatsApp"
              hint="Por ahí te avisa el local si hace falta."
              error={fieldErrors.phone}
              htmlFor={`${id}-phone`}
            >
              <input
                id={`${id}-phone`}
                required
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="11 5555 1234"
                value={customer.phone}
                onChange={(event) => setCustomer({ ...customer, phone: event.target.value })}
                aria-invalid={!!fieldErrors.phone || undefined}
                className={field}
              />
            </Field>
            {type === "DELIVERY" && (
              <Field label="Dirección" error={fieldErrors.address} htmlFor={`${id}-address`}>
                <input
                  id={`${id}-address`}
                  required
                  autoComplete="street-address"
                  placeholder="Calle, número, piso y depto"
                  value={customer.address}
                  onChange={(event) => setCustomer({ ...customer, address: event.target.value })}
                  aria-invalid={!!fieldErrors.address || undefined}
                  className={field}
                />
              </Field>
            )}
            <Field label="Nota para el local (opcional)" htmlFor={`${id}-notes`}>
              <input
                id={`${id}-notes`}
                maxLength={300}
                placeholder={
                  type === "DELIVERY" ? "Tocar timbre, dejar en portería…" : "Paso a las 18…"
                }
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                className={field}
              />
            </Field>
          </div>
        </fieldset>

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-xl bg-destructive/10 px-4 py-3 font-sans text-destructive"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending || sent}
          className="mt-6 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-primary font-sans text-lg font-semibold text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-70"
        >
          {pending || sent ? "Mandando a la cocina…" : "Mandar a la cocina"}
          {!pending && !sent && <ArrowRight aria-hidden className="size-5" />}
        </button>
        <p className="mt-3 text-center font-sans text-xs text-muted-foreground">
          El pago lo coordinás con el local.
        </p>

        <Barcode seed={`${totalCents}${lines.length}`} />
      </form>
    </div>
  );
}

function Rule() {
  return <hr aria-hidden className="my-5 border-0 border-t-2 border-dashed border-border" />;
}

function QuantityButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-8 place-items-center rounded-full border-2 border-border hover:border-primary"
    >
      {children}
    </button>
  );
}

function Field({
  label,
  hint,
  error,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {error ? (
        <p className="mt-1 text-sm text-destructive">{error}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

/** Código de barras de adorno al pie del ticket, armado con el contenido del pedido. */
function Barcode({ seed }: { seed: string }) {
  const bars = Array.from({ length: 42 }, (_, i) => {
    const digit = Number(seed[i % seed.length] ?? 1);
    return 1 + ((digit + i * 7) % 3);
  });
  return (
    <div aria-hidden className="mt-8 flex h-12 items-stretch justify-center gap-[2px] opacity-80">
      {bars.map((width, i) => (
        <span key={i} className="bg-foreground" style={{ width }} />
      ))}
    </div>
  );
}
