import { Mail, MessageCircle } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { SECTIONS } from "@/components/landing/site-header";
import { type ContactLink, contactLinks, SITE } from "@/lib/site";

/** Ícono simple de cámara para Instagram (lucide ya no trae logos de marcas). */
export function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
    </svg>
  );
}

export const CONTACT_ICON: Record<
  ContactLink["kind"],
  (props: { className?: string }) => ReactNode
> = {
  whatsapp: MessageCircle,
  email: Mail,
  instagram: InstagramIcon,
};

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid content-start gap-3">
      <h2 className="text-sm font-semibold">{title}</h2>
      <ul className="grid gap-2 text-sm text-muted-foreground">{children}</ul>
    </div>
  );
}

const linkClass = "transition-colors hover:text-foreground";

/** Pie de las páginas públicas: marca, secciones, cuenta, contacto y lo legal. */
export function SiteFooter() {
  const contact = contactLinks();
  return (
    <footer id="contacto" className="scroll-mt-20 border-t bg-card">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="grid content-start gap-4">
          <Logo />
          <p className="max-w-xs text-sm text-muted-foreground">
            Pedidos por WhatsApp, carta online, comanda y salón en un solo lugar. Hecho en Argentina
            para locales gastronómicos.
          </p>
        </div>

        <Column title="Producto">
          {SECTIONS.map((section) => (
            <li key={section.href}>
              <Link href={section.href} className={linkClass}>
                {section.label}
              </Link>
            </li>
          ))}
        </Column>

        <Column title="Tu cuenta">
          <li>
            <Link href="/registro" className={linkClass}>
              Registrá tu local
            </Link>
          </li>
          <li>
            <Link href="/login" className={linkClass}>
              Ingresar
            </Link>
          </li>
        </Column>

        <Column title="Contactanos">
          {contact.length > 0 ? (
            contact.map((link) => {
              const Icon = CONTACT_ICON[link.kind];
              return (
                <li key={link.kind}>
                  <a
                    href={link.href}
                    target={link.kind === "email" ? undefined : "_blank"}
                    rel={link.kind === "email" ? undefined : "noopener noreferrer"}
                    className={`inline-flex items-center gap-2 ${linkClass}`}
                  >
                    <Icon className="size-4 shrink-0" />
                    {link.value}
                  </a>
                </li>
              );
            })
          ) : (
            <li>
              <Link href="/registro" className={linkClass}>
                Registrá tu local y te contactamos
              </Link>
            </li>
          )}
        </Column>
      </div>

      <div className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-sm text-muted-foreground sm:px-6">
          <p>
            © {SITE.year} {SITE.name}. {SITE.tagline}
          </p>
          <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-1">
            <Link href="/privacidad" className={linkClass}>
              Privacidad
            </Link>
            <Link href="/privacidad#cookies" className={linkClass}>
              Cookies
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
