import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/brand/logo";
import { NewLocalForm } from "@/components/panel/new-local-form";
import { apiGet } from "@/lib/api";
import type { Me } from "@/lib/types";

export const metadata = { title: "Creá tu local · A Punto" };

/** Después de registrarse (o para sumar otra sede): se crea el local y se pasa a Ajustes. */
export default function NuevoLocalPage() {
  return (
    <main className="mx-auto grid w-full max-w-xl flex-1 content-center gap-8 px-4 py-12">
      <Link href="/panel" aria-label="Inicio del panel" className="justify-self-start">
        <Logo />
      </Link>
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
        <Greeting />
      </Suspense>
    </main>
  );
}

async function Greeting() {
  // Pide la sesión: sin ella, la API manda al login.
  const me = await apiGet<Me>("/auth/me");
  const first = me.name.split(" ")[0];
  return (
    <div className="grid gap-8">
      <div className="grid gap-2">
        <p className="text-sm font-medium tracking-[0.08em] text-muted-foreground uppercase">
          {me.memberships.length === 0 ? "Paso 2 de 2" : "Nuevo local"}
        </p>
        <h1 className="font-display text-4xl leading-[0.95]">
          {first ? `${first}, contanos` : "Contanos"}{" "}
          <span className="text-primary-ink">de tu local.</span>
        </h1>
        <p className="text-muted-foreground">
          Con esto ya queda andando. El logo, los colores, los horarios y la carta los cargás
          enseguida, en Ajustes.
        </p>
      </div>
      <NewLocalForm />
    </div>
  );
}
