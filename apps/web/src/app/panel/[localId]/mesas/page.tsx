import { LayoutGrid, Settings2 } from "lucide-react";
import Link from "next/link";
import { type CSSProperties, type ReactNode, Suspense } from "react";
import { AutoRefresh } from "@/components/panel/auto-refresh";
import { PageHeader } from "@/components/panel/page-header";
import { TableCard } from "@/components/panel/tables/table-card";
import { buttonVariants } from "@/components/ui/button";
import { apiGet } from "@/lib/api";
import type { Floor, Local, Me } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function MesasPage({ params }: PageProps<"/panel/[localId]/mesas">) {
  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow="Mesas"
        title="El salón"
        accent="en vivo."
        description="Quién llegó, a quién ya atendieron, quién está comiendo y quién pidió la cuenta. Se actualiza solo."
        actions={
          <>
            <AutoRefresh />
            <Suspense>
              <SetupLink params={params} />
            </Suspense>
          </>
        }
      />
      <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-muted" />}>
        <Salon params={params} />
      </Suspense>
    </div>
  );
}

/** Solo el dueño y el encargado arman el salón. */
async function canManage(localId: string) {
  const me = await apiGet<Me>("/auth/me");
  const role = me.memberships.find((membership) => membership.localId === localId)?.role;
  return role === "OWNER" || role === "MANAGER";
}

async function SetupLink({ params }: { params: Promise<{ localId: string }> }) {
  const { localId } = await params;
  if (!(await canManage(localId))) return null;
  return (
    <Link
      href={`/panel/${localId}/mesas/configurar`}
      className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-10 px-4")}
    >
      <Settings2 aria-hidden />
      Armar el salón
    </Link>
  );
}

async function Salon({ params }: { params: Promise<{ localId: string }> }) {
  const { localId } = await params;
  const [floor, local, manager] = await Promise.all([
    apiGet<Floor>(`/locals/${localId}/tables`),
    apiGet<Local>(`/locals/${localId}`),
    canManage(localId),
  ]);

  if (!local.modules.includes("DINE_IN")) {
    return (
      <Notice title="Este local no atiende en mesas.">
        Si tenés salón, activá <strong>Mesas en el local</strong> en{" "}
        <Link href={`/panel/${localId}/ajustes#local`} className="font-semibold underline">
          Ajustes
        </Link>
        .
      </Notice>
    );
  }

  const tables = floor.areas.flatMap((area) => area.tables);
  if (tables.length === 0) {
    return (
      <Notice title="Todavía no armaste el salón.">
        {manager ? (
          <>
            Creá los sectores (Salón, Vereda…) y ubicá cada mesa como está en tu local.{" "}
            <Link href={`/panel/${localId}/mesas/configurar`} className="font-semibold underline">
              Armar el salón
            </Link>
          </>
        ) : (
          "Pedile al dueño o al encargado que cargue las mesas."
        )}
      </Notice>
    );
  }

  const sessions = tables.flatMap((table) => (table.session ? [table.session] : []));
  const summary = [
    { label: "Libres", value: tables.length - sessions.length },
    { label: "Ocupadas", value: sessions.length },
    {
      label: "Sin atender",
      value: sessions.filter((session) => session.status === "SEATED").length,
      urgent: sessions.some((session) => session.status === "SEATED" && session.needsAttention),
    },
    {
      label: "Piden la cuenta",
      value: sessions.filter((session) => session.status === "BILL_REQUESTED").length,
      urgent: sessions.some(
        (session) => session.status === "BILL_REQUESTED" && session.needsAttention,
      ),
    },
  ];

  return (
    <div className="grid gap-10">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {summary.map((item) => (
          <div
            key={item.label}
            className={cn(
              "rounded-2xl border bg-card px-4 py-3",
              item.urgent && "border-destructive bg-destructive/5",
            )}
          >
            <dt className="text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">
              {item.label}
            </dt>
            <dd
              className={cn(
                "mt-1 font-display text-4xl leading-none tabular-nums",
                item.urgent && "text-destructive",
              )}
            >
              {item.value}
            </dd>
          </div>
        ))}
      </dl>

      {floor.areas
        .filter((area) => area.tables.length > 0)
        .map((area) => {
          const free = area.tables.filter((table) => !table.session).length;
          return (
            <section key={area.id} aria-labelledby={`area-${area.id}`} className="grid gap-4">
              <div className="flex items-baseline justify-between gap-3 border-b pb-2">
                <h2 id={`area-${area.id}`} className="font-display text-3xl leading-none">
                  {area.name}
                </h2>
                <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                  <LayoutGrid aria-hidden className="size-4" />
                  {area.tables.length} {area.tables.length === 1 ? "mesa" : "mesas"} · {free}{" "}
                  {free === 1 ? "libre" : "libres"}
                </p>
              </div>
              {/* En pantallas anchas, cada mesa va en su lugar del salón; en el celular, en orden. */}
              <ul
                style={{ "--cols": area.columns } as CSSProperties}
                className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-[repeat(var(--cols),minmax(0,1fr))]"
              >
                {area.tables.map((table) => (
                  <li
                    key={table.id}
                    style={{ "--x": table.x + 1, "--y": table.y + 1 } as CSSProperties}
                    className="lg:col-start-(--x) lg:row-start-(--y)"
                  >
                    <TableCard localId={localId} table={table} />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
    </div>
  );
}

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed bg-card p-8 text-center">
      <p className="font-display text-2xl">{title}</p>
      <p className="mt-2 text-muted-foreground">{children}</p>
    </div>
  );
}
