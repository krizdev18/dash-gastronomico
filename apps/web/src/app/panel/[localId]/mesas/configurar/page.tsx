import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/panel/page-header";
import { FloorEditor } from "@/components/panel/tables/floor-editor";
import { apiGet } from "@/lib/api";
import type { Floor, Local, Me } from "@/lib/types";

export default function ConfigurarMesasPage({
  params,
}: PageProps<"/panel/[localId]/mesas/configurar">) {
  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow="Mesas"
        title="Armá"
        accent="el salón."
        description="Creá los sectores y ubicá cada mesa como está en tu local. El salón en vivo las muestra en el mismo lugar."
        actions={
          <Suspense>
            <BackLink params={params} />
          </Suspense>
        }
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-muted" />}>
        <Editor params={params} />
      </Suspense>
    </div>
  );
}

async function BackLink({ params }: { params: Promise<{ localId: string }> }) {
  const { localId } = await params;
  return (
    <Link
      href={`/panel/${localId}/mesas`}
      className="inline-flex items-center gap-1.5 text-sm font-semibold hover:text-primary-ink"
    >
      <ArrowLeft aria-hidden className="size-4" />
      Volver al salón
    </Link>
  );
}

async function Editor({ params }: { params: Promise<{ localId: string }> }) {
  const { localId } = await params;
  const [floor, local, me] = await Promise.all([
    apiGet<Floor>(`/locals/${localId}/tables`),
    apiGet<Local>(`/locals/${localId}`),
    apiGet<Me>("/auth/me"),
  ]);
  const role = me.memberships.find((membership) => membership.localId === localId)?.role;
  if (role !== "OWNER" && role !== "MANAGER") {
    return (
      <p className="rounded-2xl border border-dashed bg-card p-8 text-center text-muted-foreground">
        El salón lo arman el dueño o el encargado.
      </p>
    );
  }
  return (
    <div className="grid gap-6">
      {!local.modules.includes("DINE_IN") && (
        <p className="rounded-xl bg-warning/15 px-4 py-3 text-sm">
          Las mesas están apagadas: el salón no aparece en el panel hasta que actives{" "}
          <strong>Mesas en el local</strong> en{" "}
          <Link href={`/panel/${localId}/ajustes#local`} className="font-semibold underline">
            Ajustes
          </Link>
          .
        </p>
      )}
      <FloorEditor localId={localId} areas={floor.areas} />
    </div>
  );
}
