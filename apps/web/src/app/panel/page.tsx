import { ArrowRight, Plus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/brand/logo";
import { apiGet } from "@/lib/api";
import type { Me } from "@/lib/types";

/**
 * Entrada al panel: con un solo local va directo; con varios (por ejemplo, dos sedes), se elige;
 * sin ninguno (recién registrado), a crear el suyo.
 */
export default function PanelHome() {
  return (
    <main className="mx-auto grid w-full max-w-xl flex-1 content-center gap-8 px-4 py-12">
      <Logo />
      <Suspense fallback={<p className="text-muted-foreground">Cargando tus locales…</p>}>
        <LocalPicker />
      </Suspense>
    </main>
  );
}

async function LocalPicker() {
  const me = await apiGet<Me>("/auth/me");
  if (me.memberships.length === 0) redirect("/panel/nuevo");
  if (me.memberships.length === 1) redirect(`/panel/${me.memberships[0]!.localId}/pedidos`);

  return (
    <div className="grid gap-6">
      <h1 className="font-display text-4xl leading-[0.95]">
        Hola, <span className="text-primary-ink">{me.name}.</span>
      </h1>
      <ul className="grid gap-3">
        {me.memberships.map(({ localId, local }) => (
          <li key={localId}>
            <Link
              href={`/panel/${localId}/pedidos`}
              className="flex items-center justify-between rounded-2xl border bg-card p-5 transition-colors hover:border-primary"
            >
              <span className="font-semibold">{local.name}</span>
              <ArrowRight aria-hidden className="size-4 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
      <Link
        href="/panel/nuevo"
        className="inline-flex items-center gap-1.5 justify-self-start text-sm font-semibold hover:text-primary-ink"
      >
        <Plus aria-hidden className="size-4" />
        Crear otro local
      </Link>
    </div>
  );
}
