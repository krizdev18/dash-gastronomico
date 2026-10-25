import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/brand/logo";
import { LocalTheme } from "@/components/panel/local-theme";
import { LogoutButton } from "@/components/panel/logout-button";
import { PanelNav } from "@/components/panel/panel-nav";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { apiGet } from "@/lib/api";
import type { Local, Me } from "@/lib/types";

/** "Platón × <local>": la marca del local al lado de la de Platón, con su color de acento. */
async function LocalBrand({ params }: { params: Promise<{ localId: string }> }) {
  const { localId } = await params;
  const local = await apiGet<Local>(`/locals/${localId}`);
  const logoUrl = local.branding?.logoUrl;
  return (
    <>
      <LocalTheme branding={local.branding} />
      <span className="flex items-center gap-3">
        <span aria-hidden className="text-lg text-muted-foreground">
          ×
        </span>
        {logoUrl ? (
          // En modo oscuro va sobre una base clara: los logos suelen estar hechos para fondo claro.
          // eslint-disable-next-line @next/next/no-img-element -- el logo lo carga cada local
          <img
            src={logoUrl}
            alt={local.name}
            className="h-10 w-auto dark:rounded-lg dark:bg-[#f4f3ef] dark:px-1.5 dark:py-1"
          />
        ) : (
          <span className="flex items-center gap-2">
            <span
              aria-hidden
              className="grid size-9 place-items-center rounded-full bg-primary text-base font-bold text-primary-foreground"
            >
              {local.name.charAt(0)}
            </span>
            <span className="font-semibold">{local.name}</span>
          </span>
        )}
      </span>
    </>
  );
}

/** Las pestañas dependen de lo que tenga activo el local (por ejemplo, las mesas). */
async function LocalNav({ params }: { params: Promise<{ localId: string }> }) {
  const { localId } = await params;
  const local = await apiGet<Local>(`/locals/${localId}`);
  return <PanelNav hasTables={local.modules.includes("DINE_IN")} />;
}

async function UserName() {
  const me = await apiGet<Me>("/auth/me");
  return <span className="hidden text-sm text-muted-foreground sm:inline">{me.name}</span>;
}

export default function PanelLayout({ children, params }: LayoutProps<"/panel/[localId]">) {
  return (
    <div data-local-theme className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/panel" aria-label="Inicio del panel">
              <Logo />
            </Link>
            <Suspense fallback={<span className="text-sm text-muted-foreground">Cargando…</span>}>
              <LocalBrand params={params} />
            </Suspense>
          </div>
          <Suspense>
            <LocalNav params={params} />
          </Suspense>
          <div className="ml-auto flex items-center gap-2">
            <Suspense>
              <UserName />
            </Suspense>
            <ThemeToggle />
            <LogoutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">{children}</main>
    </div>
  );
}
