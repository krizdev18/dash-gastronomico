import { Check, ExternalLink } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/panel/page-header";
import { AgentSettings } from "@/components/panel/settings/agent-settings";
import { BrandSettings } from "@/components/panel/settings/brand-settings";
import { HoursSettings } from "@/components/panel/settings/hours-settings";
import { LocalSettings } from "@/components/panel/settings/local-settings";
import { apiGet } from "@/lib/api";
import type { Local } from "@/lib/types";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { href: "#local", label: "Tu local" },
  { href: "#marca", label: "Marca" },
  { href: "#horarios", label: "Horarios" },
  { href: "#agente", label: "Agente de WhatsApp" },
];

export default function AjustesPage({
  params,
  searchParams,
}: PageProps<"/panel/[localId]/ajustes">) {
  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow="Ajustes"
        title="Tu local,"
        accent="a tu manera."
        description="Lo que cambies acá se ve al instante en tu carta online y en lo que responde tu agente."
      />
      <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-muted" />}>
        <Settings params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Settings({
  params,
  searchParams,
}: {
  params: Promise<{ localId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ localId }, query] = await Promise.all([params, searchParams]);
  const local = await apiGet<Local>(`/locals/${localId}`);
  const welcome = query.bienvenida === "1";

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[13rem_1fr]">
      <nav aria-label="Secciones de ajustes" className="grid gap-1 lg:sticky lg:top-24">
        {SECTIONS.map((section) => (
          <a
            key={section.href}
            href={section.href}
            className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            {section.label}
          </a>
        ))}
        <a
          href={`/carta/${local.slug}`}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold hover:text-primary-ink"
        >
          Ver mi carta
          <ExternalLink aria-hidden className="size-3.5" />
        </a>
      </nav>
      <div className="grid gap-6">
        <FirstSteps local={local} welcome={welcome} />
        {/* key: si cambia de local, los formularios arrancan de cero (el panel conserva páginas ocultas). */}
        <LocalSettings key={`local-${local.id}`} local={local} />
        <BrandSettings key={`marca-${local.id}`} local={local} />
        <HoursSettings key={`horarios-${local.id}`} local={local} />
        <AgentSettings key={`agente-${local.id}`} local={local} />
      </div>
    </div>
  );
}

/** Lo que le falta al local para estar listo. Desaparece cuando está todo. */
function FirstSteps({ local, welcome }: { local: Local; welcome: boolean }) {
  const steps = [
    { done: true, label: "Crear tu local", href: null },
    { done: !!local.branding?.logoUrl, label: "Subir tu logo y elegir colores", href: "#marca" },
    { done: local.openingHours.length > 0, label: "Cargar tus horarios", href: "#horarios" },
    { done: !!local.whatsappPhone, label: "Poner el WhatsApp del local", href: "#local" },
    {
      done: local._count.products > 0,
      label: "Cargar tu carta",
      href: `/panel/${local.id}/carta`,
    },
  ];
  const pending = steps.filter((step) => !step.done).length;
  if (pending === 0 && !welcome) return null;

  return (
    <section
      aria-labelledby="primeros-pasos"
      className="rounded-2xl border-2 border-primary/40 bg-accent p-5 sm:p-6"
    >
      <h2 id="primeros-pasos" className="font-display text-2xl leading-tight">
        {welcome ? `¡Listo, ${local.name} ya existe!` : "Primeros pasos"}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {pending === 0
          ? "Está todo listo: compartí tu carta y empezá a recibir pedidos."
          : `Te ${pending === 1 ? "falta 1 paso" : `faltan ${pending} pasos`} para dejarlo a punto.`}
      </p>
      <ol className="mt-4 grid gap-2">
        {steps.map((step) => (
          <li key={step.label} className="flex items-center gap-3 text-sm">
            <span
              aria-hidden
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full border-2",
                step.done
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input bg-card",
              )}
            >
              {step.done && <Check className="size-3.5" />}
            </span>
            {step.done || !step.href ? (
              <span className={cn(step.done && "text-muted-foreground line-through")}>
                {step.label}
              </span>
            ) : step.href.startsWith("#") ? (
              <a href={step.href} className="font-semibold underline-offset-4 hover:underline">
                {step.label}
              </a>
            ) : (
              <Link href={step.href} className="font-semibold underline-offset-4 hover:underline">
                {step.label}
              </Link>
            )}
            <span className="sr-only">{step.done ? "(hecho)" : "(pendiente)"}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
