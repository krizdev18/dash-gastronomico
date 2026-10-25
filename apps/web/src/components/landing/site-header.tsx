import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const SECTIONS = [
  { href: "/#como-funciona", label: "Cómo funciona" },
  { href: "/#producto", label: "Qué incluye" },
  { href: "/#salon", label: "Mesas" },
  { href: "/#reparto", label: "Reparto" },
  { href: "/#preguntas", label: "Preguntas" },
];

/** Encabezado de las páginas públicas: logo, secciones de la portada y los accesos. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-transparent bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" aria-label="Platón, inicio">
          <Logo />
        </Link>
        <nav aria-label="Secciones" className="hidden items-center gap-6 text-sm lg:flex">
          {SECTIONS.map((section) => (
            <Link
              key={section.href}
              href={section.href}
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              {section.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link
            href="/login"
            className={cn(buttonVariants({ variant: "ghost" }), "hidden h-9 px-3 sm:inline-flex")}
          >
            Ingresar
          </Link>
          <Link href="/registro" className={cn(buttonVariants(), "h-9 px-4 font-semibold")}>
            Probalo
          </Link>
        </div>
      </div>
    </header>
  );
}
