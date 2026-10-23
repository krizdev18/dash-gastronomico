import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/brand/logo";
import { LocalTheme } from "@/components/panel/local-theme";
import { PanelNav } from "@/components/panel/panel-nav";
import { apiGet } from "@/lib/api";
import type { Local } from "@/lib/types";

async function LocalIdentity({ params }: { params: Promise<{ localId: string }> }) {
  const { localId } = await params;
  const local = await apiGet<Local>(`/locals/${localId}`);
  return (
    <>
      <LocalTheme branding={local.branding} />
      <span className="flex items-center gap-3">
        <span
          aria-hidden
          className="grid size-9 place-items-center rounded-full bg-primary text-base font-bold text-primary-foreground"
        >
          {local.name.charAt(0)}
        </span>
        <span className="grid leading-tight">
          <span className="font-semibold">{local.name}</span>
          <span className="text-xs text-muted-foreground">
            {local.branding?.tagline ?? `/carta/${local.slug}`}
          </span>
        </span>
      </span>
    </>
  );
}

export default function PanelLayout({ children, params }: LayoutProps<"/panel/[localId]">) {
  return (
    <div data-local-theme className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3 sm:px-6">
          <Link href="/" aria-label="Inicio de A Punto">
            <Logo />
          </Link>
          <Suspense>
            <PanelNav />
          </Suspense>
          <div className="ml-auto">
            <Suspense
              fallback={<span className="text-sm text-muted-foreground">Cargando local…</span>}
            >
              <LocalIdentity params={params} />
            </Suspense>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">{children}</main>
    </div>
  );
}
