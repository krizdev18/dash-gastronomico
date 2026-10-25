import { ArrowLeft, Plus, Receipt, Users } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { closeTable, openTable, setTableStatus } from "@/app/panel/table-actions";
import { ActionForm } from "@/components/panel/action-form";
import { AutoRefresh } from "@/components/panel/auto-refresh";
import { HiddenFields } from "@/components/panel/hidden-fields";
import { PageHeader } from "@/components/panel/page-header";
import { SubmitButton } from "@/components/panel/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { apiGet } from "@/lib/api";
import { formatMoney } from "@/lib/menu-format";
import { sinceText, TABLE_STATUS, TABLE_STATUS_ORDER } from "@/lib/tables";
import type { Local, OrderStatus, TableDetail } from "@/lib/types";
import { cn } from "@/lib/utils";

const ORDER_STATUS: Record<OrderStatus, string> = {
  RECEIVED: "Pendiente",
  ACCEPTED: "Aceptado",
  PREPARING: "En preparación",
  READY: "Listo para llevar",
  ON_THE_WAY: "En camino",
  DELIVERED: "Entregado",
  REJECTED: "Rechazado",
  CANCELLED: "Cancelado",
};

type Params = Promise<{ localId: string; tableId: string }>;

export default function MesaPage({ params }: PageProps<"/panel/[localId]/mesas/[tableId]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-muted" />}>
      <Mesa params={params} />
    </Suspense>
  );
}

async function Mesa({ params }: { params: Params }) {
  const { localId, tableId } = await params;
  const [table, local] = await Promise.all([
    apiGet<TableDetail>(`/locals/${localId}/tables/${tableId}`),
    apiGet<Local>(`/locals/${localId}`),
  ]);
  const { session } = table;
  const ids = { localId, tableId };
  const clock = new Intl.DateTimeFormat("es-AR", {
    timeZone: local.timezone,
    hour: "2-digit",
    minute: "2-digit",
  });
  const newOrder = `/panel/${localId}/pedidos/nuevo?mesa=${tableId}`;

  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow={`Mesas · ${table.area.name}`}
        title={`Mesa ${table.name}`}
        accent={session ? `${TABLE_STATUS[session.status].label.toLowerCase()}.` : "libre."}
        description={
          session
            ? `Ocupada desde las ${clock.format(new Date(session.openedAt))}${
                session.guests ? ` · ${session.guests} personas` : ""
              } · ${sinceText(session.minutesInStatus).toLowerCase()} en este estado.`
            : `${table.seats} lugares.`
        }
        actions={
          <>
            <AutoRefresh />
            <Link
              href={`/panel/${localId}/mesas`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold hover:text-primary-ink"
            >
              <ArrowLeft aria-hidden className="size-4" />
              Volver al salón
            </Link>
          </>
        }
      />

      {!session ? (
        <section className="grid max-w-xl gap-4 rounded-2xl border bg-card p-6">
          <h2 className="font-display text-2xl">¿Llegó gente?</h2>
          <ActionForm action={openTable} className="flex flex-wrap items-end gap-3">
            <HiddenFields values={ids} />
            <label className="grid gap-1.5 text-sm font-semibold">
              Personas <span className="font-normal text-muted-foreground">(opcional)</span>
              <input
                name="guests"
                type="number"
                min={1}
                max={99}
                inputMode="numeric"
                placeholder={String(table.seats)}
                className="h-10 w-28 rounded-lg border bg-background px-3 font-normal outline-none focus:border-primary"
              />
            </label>
            <SubmitButton size="lg" className="h-10 px-5">
              Llegaron
            </SubmitButton>
          </ActionForm>
          <p className="text-sm text-muted-foreground">
            También podés{" "}
            <Link href={newOrder} className="font-semibold underline">
              cargar un pedido
            </Link>{" "}
            directamente: la mesa queda ocupada.
          </p>
        </section>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
          <section
            aria-labelledby={`cuenta-${tableId}`}
            className="grid gap-4 rounded-2xl border bg-card p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2
                id={`cuenta-${tableId}`}
                className="inline-flex items-center gap-2 font-display text-2xl"
              >
                <Receipt aria-hidden className="size-5" />
                La cuenta
              </h2>
              <Link href={newOrder} className={cn(buttonVariants({ size: "lg" }), "h-10 px-4")}>
                <Plus aria-hidden />
                Cargar pedido
              </Link>
            </div>

            {session.orderList.length === 0 ? (
              <p className="rounded-xl border border-dashed p-6 text-center text-muted-foreground">
                Todavía no pidieron nada.
              </p>
            ) : (
              <ol className="grid gap-3">
                {session.orderList.map((order) => {
                  const voided = order.status === "CANCELLED" || order.status === "REJECTED";
                  return (
                    <li
                      key={order.id}
                      className={cn("rounded-xl border p-4", voided && "opacity-60")}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="font-semibold">
                          Pedido #{order.number}{" "}
                          <span className="font-normal text-muted-foreground">
                            · {clock.format(new Date(order.createdAt))}
                          </span>
                        </p>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-xs font-semibold",
                            order.status === "READY"
                              ? "bg-warning text-[#16181d]"
                              : order.status === "DELIVERED"
                                ? "bg-success/15 text-success"
                                : "bg-muted",
                          )}
                        >
                          {ORDER_STATUS[order.status]}
                        </span>
                      </div>
                      <ul className="mt-2 grid gap-1 font-mono text-sm">
                        {order.items.map((item, i) => (
                          <li key={i}>
                            <div className="flex items-baseline gap-2">
                              <span>
                                {item.quantity}× {item.productName}
                              </span>
                              <span aria-hidden className="menu-leader" />
                              <span className={cn("tabular-nums", voided && "line-through")}>
                                {formatMoney(Number(item.unitPrice) * item.quantity)}
                              </span>
                            </div>
                            {item.options.length > 0 && (
                              <p className="text-muted-foreground">
                                + {item.options.map((option) => option.option).join(" · ")}
                              </p>
                            )}
                            {item.notes && (
                              <p className="text-muted-foreground italic">“{item.notes}”</p>
                            )}
                          </li>
                        ))}
                      </ul>
                    </li>
                  );
                })}
              </ol>
            )}

            <div className="flex items-end justify-between border-t pt-4">
              <span className="text-muted-foreground">Total</span>
              <span className="font-display text-4xl leading-none tabular-nums">
                {formatMoney(session.total)}
              </span>
            </div>
          </section>

          <aside className="grid gap-4 lg:sticky lg:top-24">
            <section
              aria-labelledby={`estado-${tableId}`}
              className="grid gap-3 rounded-2xl border bg-card p-5"
            >
              <h2 id={`estado-${tableId}`} className="font-semibold">
                ¿Cómo va la mesa?
              </h2>
              <ActionForm action={setTableStatus} className="grid gap-2">
                <HiddenFields values={ids} />
                {TABLE_STATUS_ORDER.map((status) => {
                  const current = status === session.status;
                  return (
                    <SubmitButton
                      key={status}
                      name="status"
                      value={status}
                      variant="outline"
                      aria-pressed={current}
                      className={cn(
                        "h-11 justify-start gap-3 px-3",
                        current && cn("border-2", TABLE_STATUS[status].border, "bg-accent"),
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn("size-3 rounded-full", TABLE_STATUS[status].dot)}
                      />
                      {TABLE_STATUS[status].label}
                      {current && (
                        <span className="ml-auto text-xs text-muted-foreground">Ahora</span>
                      )}
                    </SubmitButton>
                  );
                })}
              </ActionForm>
              <p className="text-xs text-muted-foreground">
                “Pidió” y “Comiendo” se marcan solos al cargar un pedido y cuando la cocina lo
                entrega.
              </p>
            </section>

            <section className="grid gap-3 rounded-2xl border bg-card p-5">
              <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                <Users aria-hidden className="size-4" />
                {session.guests ? `${session.guests} personas` : `${table.seats} lugares`}
              </p>
              {session.inKitchen > 0 && (
                <p className="rounded-lg bg-warning/15 px-3 py-2 text-sm">
                  {session.inKitchen === 1
                    ? "Hay un pedido en la cocina: se puede cerrar cuando salga."
                    : `Hay ${session.inKitchen} pedidos en la cocina: se puede cerrar cuando salgan.`}
                </p>
              )}
              <ActionForm action={closeTable} className="grid gap-2">
                <HiddenFields values={ids} />
                <SubmitButton
                  size="lg"
                  className="h-12"
                  disabled={session.inKitchen > 0}
                  confirm={`¿Cerrar la mesa ${table.name}? La cuenta es de ${formatMoney(session.total)}.`}
                >
                  Cerrar mesa · {formatMoney(session.total)}
                </SubmitButton>
              </ActionForm>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
