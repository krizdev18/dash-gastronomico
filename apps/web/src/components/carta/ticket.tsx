"use client";

import { ArrowRight, Bike, Minus, Plus, Store, X } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useId, useState, useTransition } from "react";
import { createCartDraft, placeOrder } from "@/app/carta/actions";
import { formatMoney } from "@/lib/menu-format";
import { cn } from "@/lib/utils";
import { type CartLine, useCart } from "./cart";
import { Sheet, SheetClose } from "./sheet";

type OrderType = "DELIVERY" | "TAKEAWAY";
type Customer = { name: string; phone: string; address: string };

const customerKey = (slug: string) => `platon:cliente:${slug}`;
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
  whatsappPhone,
}: {
  slug: string;
  localName: string;
  orderTypes: OrderType[];
  whatsappPhone: string | null;
}) {
  const cart = useCart();
  const [open, setOpen] = useState(false);
  // ?wa=1: la carta la abrió el link que mandó el bot de WhatsApp.
  const fromWhatsApp = useSearchParams().get("wa") === "1";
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
          whatsapp={{ phone: whatsappPhone, preferred: fromWhatsApp }}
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
  whatsapp,
}: {
  slug: string;
  localName: string;
  orderTypes: OrderType[];
  lines: CartLine[];
  totalCents: number;
  /** El número del local y si el cliente llegó desde WhatsApp (link del bot). */
  whatsapp: { phone: string | null; preferred: boolean };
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
  // Si llegó desde el link que mandó el bot, se termina por WhatsApp; si no, con el formulario
  // (y WhatsApp queda como opción si el local tiene número).
  const offerWhatsApp = whatsapp.preferred || !!whatsapp.phone;
  const [mode, setMode] = useState<"whatsapp" | "form">(whatsapp.preferred ? "whatsapp" : "form");
  const [handoff, setHandoff] = useState<{ message: string; copied: boolean } | null>(null);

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

  // El pedido ya se copió para mandarlo por WhatsApp: se muestra el mensaje y cómo mandarlo.
  if (handoff) return <WhatsAppHandoff {...handoff} phone={whatsapp.phone} />;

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

        {mode === "whatsapp" ? (
          <WhatsAppCheckout
            slug={slug}
            localName={localName}
            lines={lines}
            onReady={(result) => {
              setHandoff(result);
              store.clear();
            }}
            onUseForm={() => setMode("form")}
          />
        ) : (
          <>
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
                      onChange={(event) =>
                        setCustomer({ ...customer, address: event.target.value })
                      }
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
            {offerWhatsApp && (
              <button
                type="button"
                onClick={() => setMode("whatsapp")}
                className="mt-4 w-full text-center font-sans text-sm font-semibold underline underline-offset-4 hover:text-primary-ink"
              >
                Prefiero pedirlo por WhatsApp
              </button>
            )}
          </>
        )}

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

/**
 * Terminar por WhatsApp: el pedido se guarda con un código y se copia un mensaje para mandarle al
 * bot del local. El bot carga el pedido por el código (los precios no salen del mensaje) y pregunta
 * lo que falta: envío o retiro, nombre y dirección.
 */
function WhatsAppCheckout({
  slug,
  localName,
  lines,
  onReady,
  onUseForm,
}: {
  slug: string;
  localName: string;
  lines: CartLine[];
  onReady: (result: { message: string; copied: boolean }) => void;
  onUseForm: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function prepare() {
    setError(null);
    startTransition(async () => {
      const result = await createCartDraft(
        slug,
        lines.map((line) => ({
          productId: line.productId,
          quantity: line.quantity,
          optionIds: line.optionIds,
          notes: line.notes,
        })),
      );
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const { draft } = result;
      const message = [
        `¡Hola ${localName}! Quiero hacer este pedido (código ${draft.code}):`,
        ...draft.lines.map(
          (line) =>
            `• ${line.quantity}× ${line.productName}` +
            (line.options.length ? ` (${line.options.join(", ")})` : "") +
            (line.notes ? ` — “${line.notes}”` : ""),
        ),
        `Total: ${formatMoney(draft.total)}`,
      ].join("\n");
      onReady({ message, copied: await copy(message) });
    });
  }

  return (
    <div className="font-sans">
      <p className="text-center text-sm text-muted-foreground">
        Te copiamos el pedido para que se lo mandes por WhatsApp. Ahí te preguntamos si es envío o
        retiro y te avisamos cómo va.
      </p>
      {error && (
        <p role="alert" className="mt-4 rounded-xl bg-destructive/10 px-4 py-3 text-destructive">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={prepare}
        disabled={pending}
        className="mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-[#25d366] text-lg font-semibold text-[#0b2e1a] transition-transform active:scale-[0.98] disabled:opacity-70"
      >
        <WhatsAppIcon />
        {pending ? "Preparando…" : "Pedir por WhatsApp"}
      </button>
      <button
        type="button"
        onClick={onUseForm}
        className="mt-4 w-full text-center text-sm font-semibold underline underline-offset-4 hover:text-primary-ink"
      >
        Prefiero completar mis datos acá
      </button>
    </div>
  );
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Sin permiso para el portapapeles (algunos navegadores): se copia a mano desde el recuadro.
    return false;
  }
}

/** El pedido listo para mandar: el mensaje a la vista, copiar de nuevo y abrir WhatsApp. */
function WhatsAppHandoff({
  message,
  copied,
  phone,
}: {
  message: string;
  copied: boolean;
  phone: string | null;
}) {
  const [copiedAgain, setCopiedAgain] = useState(false);
  return (
    <div className="min-h-0 overflow-y-auto overscroll-contain px-3 pt-6 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <section
        aria-label="Pedido para WhatsApp"
        className="ticket-paper relative bg-card px-6 py-10 font-sans drop-shadow-xl"
      >
        <SheetClose
          aria-label="Cerrar"
          className="absolute top-5 right-4 grid size-10 place-items-center rounded-full hover:bg-muted"
        >
          <X className="size-5" />
        </SheetClose>
        <p role="status" className="font-display text-3xl leading-tight">
          {copied || copiedAgain ? "¡Copiamos tu pedido!" : "Tu pedido está listo."}
        </p>
        <p className="mt-2 text-muted-foreground">
          {phone
            ? "Abrí WhatsApp y mandalo tal cual: ya va escrito."
            : "Pegalo en el chat de WhatsApp del local y mandalo tal cual."}
        </p>
        <label className="mt-5 block">
          <span className="text-xs font-semibold tracking-[0.15em] text-muted-foreground uppercase">
            Mensaje
          </span>
          <textarea
            readOnly
            value={message}
            rows={Math.min(10, message.split("\n").length + 1)}
            onFocus={(event) => event.currentTarget.select()}
            className="mt-1.5 w-full resize-none rounded-xl border-2 border-border bg-background px-4 py-3 font-mono text-sm"
          />
        </label>
        {phone && (
          <a
            href={`https://wa.me/${phone}?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noreferrer"
            className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-[#25d366] text-lg font-semibold text-[#0b2e1a]"
          >
            <WhatsAppIcon />
            Abrir WhatsApp
          </a>
        )}
        <button
          type="button"
          onClick={async () => setCopiedAgain(await copy(message))}
          className="mt-3 h-12 w-full rounded-full border-2 border-border font-semibold hover:border-primary"
        >
          {copiedAgain ? "¡Copiado!" : "Copiar el mensaje"}
        </button>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          El código vale por 24 horas. Los precios los confirma el local.
        </p>
      </section>
    </div>
  );
}

function WhatsAppIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5 fill-current">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.7a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}
