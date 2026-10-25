import { MapPin, Phone, Plus, StickyNote } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { transitionOrder } from "@/app/panel/actions";
import { ActionForm } from "@/components/panel/action-form";
import { AutoRefresh } from "@/components/panel/auto-refresh";
import { HiddenFields } from "@/components/panel/hidden-fields";
import { type BoardColumnInfo, OrderBoard } from "@/components/panel/order-board";
import { PageHeader } from "@/components/panel/page-header";
import { SubmitButton } from "@/components/panel/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { apiGet } from "@/lib/api";
import { formatMoney } from "@/lib/menu-format";
import type { BoardOrder, Local, OrderStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const COLUMNS: BoardColumnInfo[] = [
  { id: "pending", title: "Pendiente", empty: "No hay pedidos nuevos." },
  { id: "preparing", title: "En preparación", empty: "Nada en la cocina." },
  { id: "ready", title: "Listo", empty: "Nada esperando salir." },
  { id: "on_the_way", title: "En camino", empty: "Ningún pedido en viaje." },
  { id: "delivered", title: "Entregado", empty: "Todavía no se entregó nada hoy." },
];

const TYPE_LABEL = { DELIVERY: "Delivery", TAKEAWAY: "Retiro", DINE_IN: "Mesa" } as const;
const SOURCE_LABEL = { WHATSAPP: "WhatsApp", MENU: "Carta online", STAFF: "Panel" } as const;
// Rechazar y cancelar no se hacen arrastrando: son botones y piden confirmación.
const CLOSE_LABEL: Partial<Record<OrderStatus, string>> = {
  REJECTED: "Rechazar",
  CANCELLED: "Cancelar",
};

export default function PedidosPage({ params }: PageProps<"/panel/[localId]/pedidos">) {
  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow="Pedidos"
        title="Pedidos"
        accent="en vivo."
        description="Arrastrá cada pedido a la columna que sigue, como una comanda. Se actualiza solo."
        actions={
          <>
            <AutoRefresh />
            <Suspense>
              <NewOrderLink params={params} />
            </Suspense>
          </>
        }
      />
      <Suspense
        fallback={
          <div className="flex gap-3 overflow-hidden xl:grid xl:grid-cols-5">
            {COLUMNS.map((column) => (
              <div
                key={column.id}
                className="h-64 w-72 shrink-0 animate-pulse rounded-2xl bg-muted xl:w-auto"
              />
            ))}
          </div>
        }
      >
        <Board params={params} />
      </Suspense>
    </div>
  );
}

async function NewOrderLink({ params }: { params: Promise<{ localId: string }> }) {
  const { localId } = await params;
  return (
    <Link
      href={`/panel/${localId}/pedidos/nuevo`}
      className={cn(buttonVariants({ size: "lg" }), "h-10 px-4")}
    >
      <Plus aria-hidden />
      Nuevo pedido
    </Link>
  );
}

/** A nombre de quién va el pedido; los de salón sin nombre, a nombre de su mesa. */
function whoOrdered(order: BoardOrder) {
  return order.customer?.name ?? (order.table ? `Mesa ${order.table.name}` : "Cliente");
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
  const onBoard = orders.filter((order) => order.column !== null);

  return (
    <OrderBoard
      localId={localId}
      columns={COLUMNS}
      items={onBoard.map((order) => ({
        id: order.id,
        label: `Pedido ${order.number} de ${whoOrdered(order)}`,
        column: order.column!,
        reachableColumns: order.reachableColumns,
      }))}
      cards={Object.fromEntries(
        onBoard.map((order) => [
          order.id,
          <OrderCard
            key={order.id}
            localId={localId}
            order={order}
            minutes={minutesSince(order.createdAt)}
            time={clock.format(new Date(order.createdAt))}
          />,
        ]),
      )}
    />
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
  const closing = order.allowedTransitions.filter((to) => CLOSE_LABEL[to]);
  const customer = whoOrdered(order);

  return (
    <div className="grid gap-3 rounded-xl border bg-card p-4">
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
            {order.table ? `Mesa ${order.table.name}` : TYPE_LABEL[order.type]}
          </span>
          <span className="rounded-full border px-2 py-0.5 text-muted-foreground">
            {SOURCE_LABEL[order.source]}
          </span>
        </div>
      </div>

      {/* Aceptado por el agente pero todavía sin empezar: que la cocina lo vea. */}
      {order.status === "ACCEPTED" && (
        <p className="text-xs font-semibold tracking-[0.08em] text-primary-ink uppercase">
          Aceptado · sin empezar
        </p>
      )}

      <div className="grid gap-1 text-sm">
        <p className="font-medium">{customer}</p>
        {order.customer?.phone && (
          <a
            href={`tel:+${order.customer.phone}`}
            draggable={false}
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

      {closing.length > 0 && (
        <ActionForm action={transitionOrder} className="-mb-1 flex justify-end">
          <HiddenFields values={{ localId, orderId: order.id }} />
          {closing.map((to) => (
            <SubmitButton
              key={to}
              name="to"
              value={to}
              size="sm"
              variant="ghost"
              className="h-8 text-muted-foreground hover:text-destructive"
              confirm={`¿${CLOSE_LABEL[to]} el pedido #${order.number} de ${customer}?`}
            >
              {CLOSE_LABEL[to]}
            </SubmitButton>
          ))}
        </ActionForm>
      )}
    </div>
  );
}
