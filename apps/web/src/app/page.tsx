import { ArrowRight, LayoutDashboard, MessageCircle, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { ProductVideo } from "@/components/landing/product-video";
import { PanelDemo } from "@/components/landing/panel-demo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const pieces = [
  {
    icon: UtensilsCrossed,
    title: "Carta en vivo",
    text: "Productos, opciones y stock. Lo que se agota desaparece solo.",
    ready: true,
  },
  {
    icon: MessageCircle,
    title: "Agente en WhatsApp",
    text: "Toma pedidos, responde consultas y conoce tu carta.",
    ready: true,
  },
  {
    icon: LayoutDashboard,
    title: "Pedidos en una pantalla",
    text: "Del mensaje del cliente al ticket de cocina, sin perder nada.",
    ready: true,
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 sm:px-6">
      <header className="flex items-center justify-between gap-4">
        <Logo />
        <ThemeToggle />
      </header>

      <section className="flex flex-1 flex-col justify-center gap-8 py-20">
        <p className="text-sm font-medium tracking-[0.08em] text-muted-foreground uppercase">
          Gestión para locales gastronómicos
        </p>
        <h1 className="max-w-4xl font-display text-6xl leading-[0.95] sm:text-8xl">
          Tu local, <span className="text-primary-ink">al toque.</span>
        </h1>
        <p className="max-w-xl text-lg text-muted-foreground">
          Un panel para gestionar la carta, los pedidos y el agente que atiende por WhatsApp.
          Pensado para adaptarse a cada local.
        </p>
        <div>
          {/* El panel pide login: cada local entra con su cuenta. */}
          <Link
            href="/login"
            className={cn(buttonVariants({ size: "lg" }), "h-11 px-5 text-base font-semibold")}
          >
            Ingresar a mi local
            <ArrowRight aria-hidden />
          </Link>
          <Link
            href="/registro"
            className={cn(
              buttonVariants({ size: "lg", variant: "outline" }),
              "h-11 px-5 text-base font-semibold",
            )}
          >
            Registrá tu local
          </Link>
        </div>
      </section>

      <section aria-label="Así se ve el panel" className="pb-20">
        <PanelDemo />
      </section>

      <section
        aria-labelledby="como-funciona"
        className="grid items-center gap-8 pb-20 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-12"
      >
        <div className="grid gap-4">
          <p className="text-sm font-medium tracking-[0.08em] text-muted-foreground uppercase">
            Cómo funciona
          </p>
          <h2 id="como-funciona" className="font-display text-5xl leading-[0.95]">
            Del WhatsApp a la cocina, <span className="text-primary-ink">al toque.</span>
          </h2>
          <p className="text-lg text-muted-foreground">
            Tu cliente pide por WhatsApp o desde tu carta online, el pedido cae ordenado en la
            comanda y lo sigue en vivo. Vos mirás cómo crece tu local.
          </p>
        </div>
        <ProductVideo />
      </section>

      <section aria-label="Qué incluye" className="grid gap-4 pb-8 md:grid-cols-3">
        {pieces.map(({ icon: Icon, title, text, ready }, i) => (
          <article key={title} className="grid gap-3 rounded-3xl border bg-card p-6">
            <div className="flex items-center justify-between">
              <span className="font-display text-4xl text-primary-ink">0{i + 1}</span>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-xs font-medium",
                  ready ? "bg-success/10 text-success" : "bg-muted text-muted-foreground",
                )}
              >
                {ready ? "Disponible" : "Próximamente"}
              </span>
            </div>
            <Icon aria-hidden className="size-5 text-muted-foreground" />
            <h2 className="text-lg font-semibold">{title}</h2>
            <p className="text-sm text-muted-foreground">{text}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
