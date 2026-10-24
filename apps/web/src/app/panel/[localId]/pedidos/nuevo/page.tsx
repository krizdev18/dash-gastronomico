import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/panel/page-header";
import { NewOrder } from "@/components/panel/new-order";
import { apiGet, publicApiGet } from "@/lib/api";
import type { Local, PublicMenu } from "@/lib/types";

const ORDER_TYPES = ["DELIVERY", "TAKEAWAY", "DINE_IN"] as const;

export default function NuevoPedidoPage({ params }: PageProps<"/panel/[localId]/pedidos/nuevo">) {
  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow="Pedidos"
        title="Nuevo"
        accent="pedido."
        description="Para lo que entra por teléfono o en el mostrador. Va directo a la comanda."
        actions={
          <Suspense>
            <BackLink params={params} />
          </Suspense>
        }
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-muted" />}>
        <Form params={params} />
      </Suspense>
    </div>
  );
}

async function BackLink({ params }: { params: Promise<{ localId: string }> }) {
  const { localId } = await params;
  return (
    <Link
      href={`/panel/${localId}/pedidos`}
      className="inline-flex items-center gap-1.5 text-sm font-semibold hover:text-primary-ink"
    >
      <ArrowLeft aria-hidden className="size-4" />
      Volver a la comanda
    </Link>
  );
}

async function Form({ params }: { params: Promise<{ localId: string }> }) {
  const { localId } = await params;
  const local = await apiGet<Local>(`/locals/${localId}`);
  // La carta con lo que se puede pedir ahora (disponible y con stock), la misma que ve el cliente.
  const menu = await publicApiGet<PublicMenu>(`/menu/${encodeURIComponent(local.slug)}`);
  const types = ORDER_TYPES.filter((type) => local.modules.includes(type));
  return <NewOrder localId={localId} menu={menu} types={types} />;
}
