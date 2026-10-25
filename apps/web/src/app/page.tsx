import {
  ArrowRight,
  Bike,
  ChartColumn,
  Check,
  CreditCard,
  LayoutDashboard,
  MessageCircle,
  Palette,
  Phone,
  Printer,
  QrCode,
  UtensilsCrossed,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { DeliveryPreview } from "@/components/landing/delivery-preview";
import { PanelDemo } from "@/components/landing/panel-demo";
import { ProductVideo } from "@/components/landing/product-video";
import { SalonPreview } from "@/components/landing/salon-preview";
import { CONTACT_ICON, SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { buttonVariants } from "@/components/ui/button";
import { contactLinks } from "@/lib/site";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    title: "Te escriben por WhatsApp",
    text: "El agente responde al instante, manda tu carta y contesta lo de siempre: horarios, dirección, envíos.",
  },
  {
    title: "Arman el pedido en tu carta",
    text: "Eligen con las opciones y los precios correctos. El pedido vuelve al WhatsApp con un código y el agente lo confirma.",
  },
  {
    title: "Entra a la comanda",
    text: "La cocina lo ve al instante y lo pasa de columna. El cliente recibe un aviso en cada paso.",
  },
  {
    title: "Se entrega",
    text: "Retiro, envío o mesa. Y queda todo guardado: clientes, pedidos y horarios.",
  },
];

const FEATURES = [
  {
    icon: MessageCircle,
    title: "Agente de WhatsApp con IA",
    text: "Atiende con el tono de tu local, conoce tu carta y tus horarios, y no inventa precios: el pedido lo arma la carta.",
  },
  {
    icon: QrCode,
    title: "Carta online con tu marca",
    text: "Tu logo, tus colores y tu link. Opciones, agotados al instante y seguimiento del pedido en vivo.",
  },
  {
    icon: LayoutDashboard,
    title: "Comanda en vivo",
    text: "Pendiente, en preparación, listo y entregado. Se arrastra como una comanda y se actualiza sola.",
  },
  {
    icon: UtensilsCrossed,
    title: "Gestor de mesas",
    text: "El salón en vivo: quién llegó, a quién atender, quién come y quién pidió la cuenta.",
  },
  {
    icon: Phone,
    title: "Pedidos por teléfono y mostrador",
    text: "Cargás un pedido en segundos y Platón reconoce a los clientes que ya te pidieron.",
  },
  {
    icon: Palette,
    title: "Tu local, a tu manera",
    text: "Horarios, modalidades, marca y agente desde el panel. Si tenés varias sedes, todas en una cuenta.",
  },
];

const COMING = [
  { icon: Bike, title: "Reparto con flota a demanda" },
  { icon: ChartColumn, title: "Métricas del local" },
  { icon: CreditCard, title: "Cobros online" },
  { icon: Printer, title: "Impresión de comandas" },
];

const FLEET_STEPS = [
  "El pedido está listo: Platón le pide un repartidor a una flota asociada, con la dirección y el tamaño del pedido.",
  "La flota busca al repartidor disponible más cercano y lo asigna. Vos ves quién viene y en cuánto llega.",
  "Tu cliente recibe por WhatsApp el link para seguir el envío.",
  "Cuando llega, toca el timbre y el pedido queda entregado solo en tu tablero.",
];

const FAQ = [
  {
    q: "¿Tengo que instalar algo?",
    a: "No. Platón funciona en el navegador, en la computadora, la tablet o el celular. Entrás con tu email y listo.",
  },
  {
    q: "¿El agente atiende mi número de WhatsApp?",
    a: "Sí: atiende el WhatsApp de tu local, con el nombre y el tono que elijas. Lo conectamos juntos al empezar.",
  },
  {
    q: "¿Y si el agente no entiende algo?",
    a: "No adivina: los precios y las opciones salen siempre de tu carta, y el pedido se confirma recién cuando el cliente dice que sí. Lo que no sabe, te lo deja a vos.",
  },
  {
    q: "¿Los clientes y los datos son míos?",
    a: "Sí. Los clientes que te piden son tuyos: no se comparten con otros locales ni se usan para publicidad.",
  },
  {
    q: "¿Sirve si tengo salón, delivery y retiro?",
    a: "Sí. Elegís qué modalidades usás, y si tenés mesas armás el salón tal como es.",
  },
  {
    q: "¿Cuánto cuesta?",
    a: "Depende del tamaño de tu local y de cuántos pedidos tomás. Registrate o escribinos y te armamos una propuesta.",
  },
];

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="text-sm font-medium tracking-[0.08em] text-muted-foreground uppercase">
      {children}
    </p>
  );
}

function SectionTitle({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="font-display text-4xl leading-[0.95] sm:text-5xl">
      {children}
    </h2>
  );
}

function Bullet({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary/15 text-primary-ink">
        <Check aria-hidden className="size-3.5" />
      </span>
      <span>{children}</span>
    </li>
  );
}

export default function Home() {
  const contact = contactLinks();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-28 px-4 pb-28 sm:px-6">
        {/* ── Hero ── */}
        <section className="grid gap-8 pt-16 sm:pt-24">
          <Eyebrow>Para locales gastronómicos</Eyebrow>
          <h1 className="max-w-4xl font-display text-6xl leading-[0.95] sm:text-8xl">
            Tu local, <span className="text-primary-ink">al toque.</span>
          </h1>
          <p className="max-w-2xl text-lg text-muted-foreground sm:text-xl">
            Platón atiende tu WhatsApp con inteligencia artificial, convierte tu carta en pedidos y
            ordena la cocina y el salón en una sola pantalla. Con tu marca y tus clientes, sin
            depender de las apps de delivery.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/registro"
              className={cn(buttonVariants({ size: "lg" }), "h-12 px-6 text-base font-semibold")}
            >
              Registrá tu local
              <ArrowRight aria-hidden />
            </Link>
            {/* El panel pide login: cada local entra con su cuenta. */}
            <Link
              href="/login"
              className={cn(
                buttonVariants({ size: "lg", variant: "outline" }),
                "h-12 px-6 text-base font-semibold",
              )}
            >
              Ingresar a mi local
            </Link>
          </div>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {["Sin instalar nada", "En la compu y en el celular", "Retiro, envío y salón"].map(
              (item) => (
                <li key={item} className="inline-flex items-center gap-2">
                  <Check aria-hidden className="size-4 text-success" />
                  {item}
                </li>
              ),
            )}
          </ul>
        </section>

        <section aria-label="Así se ve el panel">
          <PanelDemo />
        </section>

        {/* ── Cómo funciona ── */}
        <section
          id="como-funciona"
          aria-labelledby="como-funciona-titulo"
          className="grid scroll-mt-24 items-start gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-14"
        >
          <div className="grid gap-6">
            <Eyebrow>Cómo funciona</Eyebrow>
            <SectionTitle id="como-funciona-titulo">
              Del WhatsApp a la cocina, <span className="text-primary-ink">al toque.</span>
            </SectionTitle>
            <ol className="grid gap-5">
              {STEPS.map((step, i) => (
                <li key={step.title} className="grid grid-cols-[auto_1fr] gap-4">
                  <span className="grid size-9 place-items-center rounded-full bg-foreground font-display text-lg text-background">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="font-semibold">{step.title}</h3>
                    <p className="text-muted-foreground">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="lg:sticky lg:top-24">
            <ProductVideo />
          </div>
        </section>

        {/* ── Qué incluye ── */}
        <section
          id="producto"
          aria-labelledby="producto-titulo"
          className="grid scroll-mt-24 gap-10"
        >
          <div className="grid max-w-2xl gap-4">
            <Eyebrow>Qué incluye</Eyebrow>
            <SectionTitle id="producto-titulo">
              Todo tu local, <span className="text-primary-ink">en un solo panel.</span>
            </SectionTitle>
            <p className="text-lg text-muted-foreground">
              Desde el primer mensaje del cliente hasta la cuenta de la mesa. Sin papeles, sin
              grupos de WhatsApp y sin anotar en la libreta.
            </p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="grid content-start gap-3 rounded-3xl border bg-card p-6">
                <span className="grid size-11 place-items-center rounded-2xl bg-primary/12 text-primary-ink">
                  <Icon aria-hidden className="size-5" />
                </span>
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3 rounded-3xl border border-dashed p-5">
            <span className="rounded-full bg-muted px-3 py-1 text-sm font-semibold">
              Próximamente
            </span>
            {COMING.map(({ icon: Icon, title }) => (
              <span
                key={title}
                className="inline-flex items-center gap-2 text-sm text-muted-foreground"
              >
                <Icon aria-hidden className="size-4" />
                {title}
              </span>
            ))}
          </div>
        </section>

        {/* ── Salón ── */}
        <section
          id="salon"
          aria-labelledby="salon-titulo"
          className="grid scroll-mt-24 items-center gap-10 lg:grid-cols-2 lg:gap-14"
        >
          <div className="grid gap-6">
            <Eyebrow>Gestor de mesas</Eyebrow>
            <SectionTitle id="salon-titulo">
              Cada mesa, <span className="text-primary-ink">a la vista.</span>
            </SectionTitle>
            <p className="text-lg text-muted-foreground">
              El salón en vivo, en la pantalla del encargado o en el celular del mozo. Nadie se
              queda esperando la carta ni la cuenta.
            </p>
            <ul className="grid gap-3">
              <Bullet>
                <strong className="font-semibold">Armá tu salón como es:</strong> sectores (salón,
                vereda, patio) y cada mesa en su lugar, arrastrándola.
              </Bullet>
              <Bullet>
                <strong className="font-semibold">Todo de un vistazo:</strong> llegó, con la carta,
                pidió, comiendo y pidió la cuenta. Lo que espera hace rato se marca en rojo.
              </Bullet>
              <Bullet>
                <strong className="font-semibold">La cuenta de cada mesa:</strong> los pedidos van a
                la cocina y se suman solos. “Pidió” y “Comiendo” se marcan sin tocar nada.
              </Bullet>
            </ul>
          </div>
          <SalonPreview />
        </section>

        {/* ── Reparto ── */}
        <section
          id="reparto"
          aria-labelledby="reparto-titulo"
          className="grid scroll-mt-24 items-center gap-10 lg:grid-cols-2 lg:gap-14"
        >
          <div className="order-2 lg:order-1">
            <DeliveryPreview />
          </div>
          <div className="order-1 grid gap-6 lg:order-2">
            <Eyebrow>Reparto</Eyebrow>
            <SectionTitle id="reparto-titulo">
              Sale, llega y <span className="text-primary-ink">toca el timbre.</span>
            </SectionTitle>
            <div className="grid gap-2 rounded-2xl border bg-card p-5">
              <h3 className="font-semibold">Hoy, con tu cadete</h3>
              <p className="text-muted-foreground">
                Pasás el pedido a “En camino” y tu cliente recibe el aviso. Cuando lo entrega, queda
                registrado.
              </p>
            </div>
            <div className="grid gap-3 rounded-2xl border border-dashed p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">Flota a demanda</h3>
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold">
                  Próximamente
                </span>
              </div>
              <p className="text-muted-foreground">
                Sin cadetes fijos: Platón busca un repartidor solo cuando lo necesitás.
              </p>
              <ol className="grid gap-3">
                {FLEET_STEPS.map((step, i) => (
                  <li key={step} className="grid grid-cols-[auto_1fr] gap-3 text-sm">
                    <span className="grid size-6 place-items-center rounded-full border font-semibold">
                      {i + 1}
                    </span>
                    <span className="text-muted-foreground">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* ── Preguntas ── */}
        <section
          id="preguntas"
          aria-labelledby="preguntas-titulo"
          className="grid scroll-mt-24 gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-14"
        >
          <div className="grid content-start gap-4">
            <Eyebrow>Preguntas frecuentes</Eyebrow>
            <SectionTitle id="preguntas-titulo">
              Lo que <span className="text-primary-ink">siempre nos preguntan.</span>
            </SectionTitle>
          </div>
          <div className="divide-y rounded-3xl border bg-card">
            {FAQ.map(({ q, a }) => (
              <details key={q} className="group px-6 py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                  {q}
                  <span
                    aria-hidden
                    className="text-2xl leading-none text-muted-foreground transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 text-muted-foreground">{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ── Llamado final ── */}
        <section
          aria-labelledby="sumate"
          className="grid gap-6 rounded-[2rem] bg-foreground p-8 text-background sm:p-14"
        >
          <h2 id="sumate" className="max-w-3xl font-display text-5xl leading-[0.95] sm:text-6xl">
            Sumá tu local a <span className="text-primary">Platón.</span>
          </h2>
          <p className="max-w-xl text-lg opacity-80">
            Creá tu cuenta, cargá tu carta y empezá a tomar pedidos. Te acompañamos en la puesta en
            marcha.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/registro"
              className={cn(buttonVariants({ size: "lg" }), "h-12 px-6 text-base font-semibold")}
            >
              Registrá tu local
              <ArrowRight aria-hidden />
            </Link>
            {contact.map((link) => {
              const Icon = CONTACT_ICON[link.kind];
              return (
                <a
                  key={link.kind}
                  href={link.href}
                  target={link.kind === "email" ? undefined : "_blank"}
                  rel={link.kind === "email" ? undefined : "noopener noreferrer"}
                  className="inline-flex h-12 items-center gap-2 rounded-lg border border-background/25 px-5 font-semibold transition-colors hover:bg-background/10"
                >
                  <Icon className="size-4" />
                  {link.kind === "email" ? "Escribinos" : link.label}
                </a>
              );
            })}
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
