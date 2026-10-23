import { MapPin, Phone, StickyNote } from "lucide-react";
import { Suspense } from "react";
import { transitionOrder } from "@/app/panel/actions";
import { ActionForm } from "@/components/panel/action-form";
import { AutoRefresh } from "@/components/panel/auto-refresh";
import { HiddenFields } from "@/components/panel/hidden-fields";
import { PageHeader } from "@/components/panel/page-header";
import { SubmitButton } from "@/components/panel/submit-button";
import { apiGet } from "@/lib/api";
import { formatMoney } from "@/lib/menu-format";
import type { BoardColumn, BoardOrder, Local, OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const COLUMNS: { id: BoardColumn; title: string; empty: string }[] = [
  { id: "pending", title: "Pendiente", empty: "No hay pedidos nuevos." },
  { id: "preparing", title: "En preparación", empty: "Nada en la cocina." },
  { id: "on_the_way", title: "En camino", empty: "Ningún pedido en viaje." },
  { id: "delivered", title: "Entregado", empty: "Todavía no se entregó nada hoy." },
];

const TYPE_LABEL = { DELIVERY: "Delivery", TAKEAWAY: "Retiro", DINE_IN: "Mesa" } as const;
const SOURCE_LABEL = { WHATSAPP: "WhatsApp", MENU: "Carta online", STAFF: "Panel" } as const;
// Dentro de "En preparación" se distingue en qué paso está.
const STEP_LABEL: Partial<Record<OrderStatus, string>> = {
  ACCEPTED: "Aceptado",
  PREPARING: "Preparando",
  READY: "Listo",
};
// Texto del botón según el estado al que pasa.
const ACTION_LABEL: Record<OrderStatus, string> = {
  RECEIVED: "",
  ACCEPTED: "Aceptar",
  PREPARING: "Empezar a preparar",
  READY: "Marcar listo",
  ON_THE_WAY: "Despachar",
  DELIVERED: "Entregado",
  REJECTED: "Rechazar",
  CANCELLED: "Cancelar",
};
const DESTRUCTIVE: OrderStatus[] = ["REJECTED", "CANCELLED"];

export default function PedidosPage({ params }: PageProps<"/panel/[localId]/pedidos">) {
  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow="Pedidos"
        title="Pedidos"
        accent="en vivo."
        description="Lo que entra por WhatsApp, la carta online o el panel. Se actualiza solo."
        actions={<AutoRefresh />}
      />
      <Suspense
        fallback={
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {COLUMNS.map((column) => (
              <div key={column.id} className="h-64 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
        }
      >
        <Board params={params} />
      </Suspense>
    </div>
  );
}

/** Minutos desde que entró el pedido. Se calcula en el servidor en cada carga del tablero. */
function minutesSince(createdAt: string) {
  return Math.floor((Date.now() - new Date(createdAt).getTime()) / 60_000);
}

async function Board({ params }: { params: Promise<{ localId: string }> }) {
  const { localId } = await params;
  const [orders, local] = await Promise.all([
    apiGet<BoardOrder[]>(`/locals/${localId}/orders`),
    apiGet<Local>(`/locals/${localId}`),
  ]);
  const clock = new Intl.DateTimeFormat("es-AR", {
    timeZone: local.timezone,
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-4">
      {COLUMNS.map((column) => {
        const list = orders.filter((order) => order.column === column.id);
        // Los entregados, del más reciente al más viejo; el resto, por orden de llegada.
        if (column.id === "delivered") list.reverse();
        return (
          <section
            key={column.id}
            aria-label={column.title}
            className={cn(
              "grid gap-3 rounded-2xl border p-3",
              column.id === "pending" && list.length > 0
                ? "border-primary/40 bg-accent"
                : "bg-muted/40",
            )}
          >
            <div className="flex items-center justify-between px-1">
              <h2 className="font-semibold">{column.title}</h2>
              <span className="rounded-full bg-card px-2 py-0.5 text-xs font-semibold tabular-nums">
                {list.length}
              </span>
            </div>
            {list.length === 0 ? (
              <p className="px-1 pb-2 text-sm text-muted-foreground">{column.empty}</p>
            ) : (
              <ul className="grid gap-3">
                {list.map((order) => (
                  <OrderCard
                    key={order.id}
                    localId={localId}
                    order={order}
                    minutes={minutesSince(order.createdAt)}
                    time={clock.format(new Date(order.createdAt))}
                  />
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

function waitingText(minutes: number) {
  if (minutes < 1) return "Recién";
  if (minutes < 60) return `Hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `Hace ${hours} h ${minutes % 60} min`;
}

function OrderCard({
  localId,
  order,
  minutes,
  time,
}: {
  localId: string;
  order: BoardOrder;
  minutes: number;
  time: string;
}) {
  const late = order.status === "RECEIVED" && minutes >= 5;
  const primary = order.allowedTransitions.filter((to) => !DESTRUCTIVE.includes(to));
  const destructive = order.allowedTransitions.filter((to) => DESTRUCTIVE.includes(to));
  const customer = order.customer?.name ?? "Cliente";

  return (
    <li
      aria-label={`Pedido ${order.number} de ${customer}`}
      className="grid gap-3 rounded-xl border bg-card p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-display text-2xl leading-none">#{order.number}</p>
          <p
            className={cn(
              "mt-1 text-xs",
              late ? "font-semibold text-destructive" : "text-muted-foreground",
            )}
          >
            {waitingText(minutes)} · {time}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-1 text-xs">
          <span className="rounded-full bg-muted px-2 py-0.5 font-medium">
            {TYPE_LABEL[order.type]}
          </span>
          <span className="rounded-full border px-2 py-0.5 text-muted-foreground">
            {SOURCE_LABEL[order.source]}
          </span>
        </div>
      </div>

      {STEP_LABEL[order.status] && (
        <p className="text-xs font-semibold tracking-[0.08em] text-primary-ink uppercase">
          {STEP_LABEL[order.status]}
        </p>
      )}

      <div className="grid gap-1 text-sm">
        <p className="font-medium">{customer}</p>
        {order.customer?.phone && (
          <a
            href={`tel:+${order.customer.phone}`}
            className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <Phone aria-hidden className="size-3.5" />+{order.customer.phone}
          </a>
        )}
        {order.deliveryAddress && (
          <p className="inline-flex items-start gap-1.5 text-muted-foreground">
            <MapPin aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            {order.deliveryAddress}
          </p>
        )}
      </div>

      <ul className="grid gap-1.5 border-t pt-3 text-sm">
        {order.items.map((item, i) => (
          <li key={i}>
            <span className="font-semibold tabular-nums">{item.quantity}×</span> {item.productName}
            {item.options.length > 0 && (
              <span className="block pl-5 text-xs text-muted-foreground">
                {item.options.map((option) => option.option).join(" · ")}
              </span>
            )}
            {item.notes && (
              <span className="block pl-5 text-xs italic text-muted-foreground">
                “{item.notes}”
              </span>
            )}
          </li>
        ))}
      </ul>

      {order.notes && (
        <p className="flex items-start gap-2 rounded-lg bg-warning/15 px-3 py-2 text-sm">
          <StickyNote aria-hidden className="mt-0.5 size-4 shrink-0" />
          {order.notes}
        </p>
      )}

      <div className="flex items-center justify-between border-t pt-3">
        <span className="text-xs text-muted-foreground">Total</span>
        <span className="font-display text-xl leading-none">{formatMoney(order.total)}</span>
      </div>

      {order.allowedTransitions.length > 0 && (
        <ActionForm action={transitionOrder} className="flex flex-wrap gap-2">
          <HiddenFields values={{ localId, orderId: order.id }} />
          {primary.map((to) => (
            <SubmitButton
              key={to}
              name="to"
              value={to}
              size="sm"
              className="h-9 flex-1 font-semibold"
            >
              {ACTION_LABEL[to]}
            </SubmitButton>
          ))}
          {destructive.map((to) => (
            <SubmitButton
              key={to}
              name="to"
              value={to}
              size="sm"
              variant="ghost"
              className="h-9 text-muted-foreground hover:text-destructive"
              confirm={`¿${ACTION_LABEL[to]} el pedido #${order.number} de ${customer}?`}
            >
              {ACTION_LABEL[to]}
            </SubmitButton>
          ))}
        </ActionForm>
      )}
    </li>
  );
}
