import { ArrowLeft, Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CartaFooter } from "@/components/carta/carta-footer";
import { CartaTheme } from "@/components/carta/carta-theme";
import { CartaRoot } from "@/components/carta/sheet";
import { AutoRefresh } from "@/components/panel/auto-refresh";
import { publicApiGet } from "@/lib/api";
import { formatMoney } from "@/lib/menu-format";
import type { OrderStatus, PublicMenu, TrackedOrder } from "@/lib/types";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Tu pedido",
  // El link es privado: que no aparezca en buscadores.
  robots: { index: false },
};

type Step = { label: string; statuses: OrderStatus[] };

/** Los pasos que ve el cliente: los mismos de la comanda del local, contados para afuera. */
function stepsFor(type: TrackedOrder["type"]): Step[] {
  return [
    { label: "Recibido", statuses: ["RECEIVED"] },
    { label: "En preparación", statuses: ["ACCEPTED", "PREPARING"] },
    { label: type === "DELIVERY" ? "Listo" : "Listo para retirar", statuses: ["READY"] },
    ...(type === "DELIVERY"
      ? [{ label: "En camino", statuses: ["ON_THE_WAY"] as OrderStatus[] }]
      : []),
    { label: type === "DELIVERY" ? "Entregado" : "Retirado", statuses: ["DELIVERED"] },
  ];
}

const HEADLINE: Record<OrderStatus, (type: TrackedOrder["type"]) => [string, string]> = {
  RECEIVED: () => ["Recibimos tu pedido.", "El local lo está mirando. En un ratito lo empiezan."],
  ACCEPTED: () => ["Tu pedido entró a la cocina.", "Ya lo aceptaron y lo empiezan enseguida."],
  PREPARING: () => ["Lo están preparando.", "Tu pedido está en marcha."],
  READY: (type) =>
    type === "DELIVERY"
      ? ["¡Está listo!", "Sale en cuanto llegue quien lo lleva."]
      : ["¡Está listo!", "Podés pasar a buscarlo."],
  ON_THE_WAY: () => ["Va en camino.", "Tu pedido ya salió para tu casa."],
  DELIVERED: (type) =>
    type === "DELIVERY"
      ? ["Entregado. ¡Que lo disfrutes!", "Gracias por pedir."]
      : ["Retirado. ¡Que lo disfrutes!", "Gracias por pedir."],
  REJECTED: () => [
    "El local no pudo tomar tu pedido.",
    "Puede que se haya agotado algo o que estén cerrando. Escribiles si querés.",
  ],
  CANCELLED: () => ["Tu pedido se canceló.", "Si no sabés por qué, escribile al local."],
};

export default function SeguimientoPage({ params }: PageProps<"/carta/[slug]/pedido/[code]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto mt-24 h-64 w-full max-w-md animate-pulse rounded-3xl bg-muted" />
      }
    >
      <Seguimiento params={params} />
    </Suspense>
  );
}

async function Seguimiento({ params }: { params: Promise<{ slug: string; code: string }> }) {
  const { slug, code } = await params;
  const [order, menu] = await Promise.all([
    publicApiGet<TrackedOrder>(
      `/menu/${encodeURIComponent(slug)}/orders/${encodeURIComponent(code)}`,
    ),
    publicApiGet<PublicMenu>(`/menu/${encodeURIComponent(slug)}`),
  ]);
  const { local } = menu;
  const clock = new Intl.DateTimeFormat("es-AR", {
    timeZone: local.timezone,
    hour: "2-digit",
    minute: "2-digit",
  });
  const steps = stepsFor(order.type);
  const closed = order.status === "REJECTED" || order.status === "CANCELLED";
  const current = steps.findIndex((step) => step.statuses.includes(order.status));
  // Cuándo llegó a cada paso: el primer evento con alguno de sus estados.
  const reachedAt = (step: Step) =>
    order.events.find((event) => step.statuses.includes(event.toStatus))?.createdAt;
  const [headline, subline] = HEADLINE[order.status](order.type);
  const finished = order.status === "DELIVERED" || closed;

  return (
    <CartaRoot>
      <CartaTheme branding={local.branding} />
      <main className="mx-auto w-full max-w-md flex-1 px-5 pt-6 pb-12">
        <div className="flex items-center justify-between gap-4">
          <Link
            href={`/carta/${slug}`}
            className="inline-flex items-center gap-1.5 rounded-full py-2 pr-3 text-sm font-semibold hover:text-primary-ink"
          >
            <ArrowLeft aria-hidden className="size-4" />
            Volver a la carta
          </Link>
          {!finished && <AutoRefresh intervalMs={8_000} />}
        </div>

        <p className="mt-10 font-mono text-xs tracking-[0.25em] text-muted-foreground uppercase">
          {local.name} · Pedido
        </p>
        <h1
          className="mt-1 font-display leading-[0.8] tabular-nums"
          // Grande, pero que entre en el ancho aunque el número sea largo (cada cifra ≈ 0,62em).
          style={{
            fontSize: `min(9rem, calc(min(100vw, 28rem) * 0.86 / ${(String(order.number).length + 1) * 0.62}))`,
          }}
        >
          #{order.number}
        </h1>
        <p role="status" className="mt-6 font-display text-3xl leading-tight text-balance">
          {headline}
        </p>
        <p className="mt-2 text-muted-foreground">{subline}</p>

        {!closed && (
          <ol aria-label="Estado del pedido" className="mt-10 grid">
            {steps.map((step, index) => {
              const done = index < current || order.status === "DELIVERED";
              const now = index === current && order.status !== "DELIVERED";
              const at = reachedAt(step);
              return (
                <li
                  key={step.label}
                  aria-current={now ? "step" : undefined}
                  className="relative flex gap-4 pb-7 last:pb-0"
                >
                  {index < steps.length - 1 && (
                    <span
                      aria-hidden
                      className={cn(
                        "absolute top-8 bottom-0 left-3.75 w-0.5",
                        done ? "bg-primary" : "bg-border",
                      )}
                    />
                  )}
                  <span
                    aria-hidden
                    className={cn(
                      "relative grid size-8 shrink-0 place-items-center rounded-full border-2",
                      done && "border-primary bg-primary text-primary-foreground",
                      now && "border-primary bg-background",
                      !done && !now && "border-border bg-background",
                    )}
                  >
                    {done && <Check className="size-4" />}
                    {now && (
                      <>
                        <span className="absolute inset-0 rounded-full bg-primary/30 motion-safe:animate-ping" />
                        <span className="size-3 rounded-full bg-primary" />
                      </>
                    )}
                  </span>
                  <span className="pt-1">
                    <span
                      className={cn(
                        "block font-semibold",
                        !done && !now && "text-muted-foreground",
                        now && "text-primary-ink",
                      )}
                    >
                      {step.label}
                    </span>
                    {at && (done || now) && (
                      <span className="font-mono text-xs text-muted-foreground">
                        {clock.format(new Date(at))}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        <section
          aria-label="Tu ticket"
          className="ticket-paper mt-12 bg-card px-6 py-9 font-mono text-sm drop-shadow-lg"
        >
          <p className="text-center text-[0.7rem] tracking-[0.3em] text-muted-foreground uppercase">
            {order.type === "DELIVERY" ? "Envío" : "Retiro"} ·{" "}
            {clock.format(new Date(order.createdAt))}
          </p>
          <hr aria-hidden className="my-5 border-0 border-t-2 border-dashed border-border" />
          <ul className="grid gap-3">
            {order.items.map((item, index) => (
              <li key={index}>
                <div className="flex items-baseline gap-2">
                  <span className="font-semibold uppercase">
                    {item.quantity}× {item.productName}
                  </span>
                  <span aria-hidden className="menu-leader" />
                  <span className="tabular-nums">
                    {formatMoney(Number(item.unitPrice) * item.quantity)}
                  </span>
                </div>
                {item.options.length > 0 && (
                  <p className="text-muted-foreground">
                    + {item.options.map((option) => option.option).join(" · ")}
                  </p>
                )}
                {item.notes && <p className="text-muted-foreground italic">“{item.notes}”</p>}
              </li>
            ))}
          </ul>
          <hr aria-hidden className="my-5 border-0 border-t-2 border-dashed border-border" />
          <div className="flex items-end justify-between">
            <span className="text-xs tracking-[0.2em] uppercase">Total</span>
            <span className="font-display text-3xl leading-none tabular-nums">
              {formatMoney(order.total)}
            </span>
          </div>
          {(order.deliveryAddress || order.notes) && (
            <>
              <hr aria-hidden className="my-5 border-0 border-t-2 border-dashed border-border" />
              {order.deliveryAddress && <p>Envío a: {order.deliveryAddress}</p>}
              {order.notes && <p className="mt-1 text-muted-foreground">Nota: {order.notes}</p>}
            </>
          )}
        </section>

        <p className="mt-8 text-center text-sm text-muted-foreground">
          Guardá este link para volver a ver tu pedido.
          {!finished && " Se actualiza solo."}
        </p>
      </main>
      <CartaFooter />
    </CartaRoot>
  );
}
