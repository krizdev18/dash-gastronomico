import { Plus, Users } from "lucide-react";
import Link from "next/link";
import { closeTable, openTable, setTableStatus } from "@/app/panel/table-actions";
import { ActionForm } from "@/components/panel/action-form";
import { HiddenFields } from "@/components/panel/hidden-fields";
import { SubmitButton } from "@/components/panel/submit-button";
import { buttonVariants } from "@/components/ui/button";
import { formatMoney } from "@/lib/menu-format";
import { sinceText, TABLE_STATUS } from "@/lib/tables";
import type { FloorTable } from "@/lib/types";
import { cn } from "@/lib/utils";

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/**
 * Una mesa del salón en vivo: cómo va, hace cuánto, cuánto lleva la cuenta y el botón del paso que
 * sigue. Lo urgente (sin atender o esperando la cuenta hace rato) se marca en rojo.
 */
export function TableCard({ localId, table }: { localId: string; table: FloorTable }) {
  const { session } = table;
  const detail = `/panel/${localId}/mesas/${table.id}`;
  const ids = { localId, tableId: table.id };
  const status = session ? TABLE_STATUS[session.status] : null;

  return (
    <article
      aria-label={`Mesa ${table.name}`}
      className={cn(
        "flex h-full min-h-40 flex-col gap-2 rounded-2xl border-2 p-3 transition-colors",
        session && status ? cn("bg-card", status.border) : "border-dashed bg-card/40",
        session?.needsAttention && "ring-2 ring-destructive ring-offset-2 ring-offset-background",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <Link
          href={detail}
          className="font-display text-3xl leading-none hover:text-primary-ink"
          aria-label={`Ver la mesa ${table.name}`}
        >
          {table.name}
        </Link>
        <span
          className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums"
          title={session?.guests ? "Personas en la mesa" : "Lugares"}
        >
          <Users aria-hidden className="size-3.5" />
          {session?.guests ?? table.seats}
        </span>
      </div>

      {session && status ? (
        <>
          <span
            className={cn("w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold", status.badge)}
          >
            {status.label}
          </span>
          <p
            className={cn(
              "text-xs",
              session.needsAttention ? "font-semibold text-destructive" : "text-muted-foreground",
            )}
          >
            {session.status === "SEATED" && "Sin atender · "}
            {sinceText(session.minutesInStatus)}
          </p>
          {session.orders > 0 && (
            <p className="text-sm">
              <span className="font-semibold tabular-nums">{formatMoney(session.total)}</span>
              <span className="text-muted-foreground">
                {" · "}
                {session.inKitchen > 0
                  ? `${session.inKitchen} en cocina`
                  : session.ready > 0
                    ? `${session.ready} para llevar`
                    : plural(session.orders, "pedido", "pedidos")}
              </span>
            </p>
          )}
          <div className="mt-auto flex items-center gap-1.5 pt-1">
            {session.next ? (
              <ActionForm action={setTableStatus} className="flex min-w-0 flex-1 flex-wrap">
                <HiddenFields values={ids} />
                <SubmitButton
                  name="status"
                  value={session.next}
                  size="sm"
                  className="w-full min-w-0 truncate"
                >
                  {TABLE_STATUS[session.next].action}
                </SubmitButton>
              </ActionForm>
            ) : (
              <ActionForm action={closeTable} className="flex min-w-0 flex-1 flex-wrap">
                <HiddenFields values={ids} />
                <SubmitButton
                  size="sm"
                  className="w-full min-w-0 truncate"
                  confirm={`¿Cerrar la mesa ${table.name}? La cuenta es de ${formatMoney(session.total)}.`}
                >
                  Cerrar mesa
                </SubmitButton>
              </ActionForm>
            )}
            <Link
              href={`/panel/${localId}/pedidos/nuevo?mesa=${table.id}`}
              aria-label={`Cargar un pedido para la mesa ${table.name}`}
              title="Cargar pedido"
              className={cn(
                buttonVariants({ size: "sm", variant: "outline" }),
                "size-8 shrink-0 p-0",
              )}
            >
              <Plus aria-hidden className="size-4" />
            </Link>
          </div>
        </>
      ) : (
        <>
          <span className="text-sm text-muted-foreground">Libre</span>
          <ActionForm action={openTable} className="mt-auto flex flex-wrap">
            <HiddenFields values={ids} />
            <SubmitButton size="sm" variant="outline" className="w-full">
              Llegaron
            </SubmitButton>
          </ActionForm>
        </>
      )}
    </article>
  );
}
