"use client";

import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const sections = [
  { href: "pedidos", label: "Pedidos" },
  { href: "mesas", label: "Mesas", onlyWithTables: true },
  { href: "carta", label: "Carta" },
  { href: "opciones", label: "Opciones" },
  { href: "agente", label: "Agente" },
  { href: "ajustes", label: "Ajustes" },
];

/**
 * Pestañas del panel: la activa en tinta, con el subrayado en el color de acento. "Mesas" aparece
 * solo si el local atiende en mesas (lo activa en Ajustes).
 */
export function PanelNav({ hasTables = false }: { hasTables?: boolean }) {
  const { localId } = useParams<{ localId: string }>();
  const pathname = usePathname();
  return (
    <nav className="flex flex-wrap gap-x-6 gap-y-1 text-base">
      {sections
        .filter((section) => hasTables || !section.onlyWithTables)
        .map(({ href, label }) => {
          const path = `/panel/${localId}/${href}`;
          const active = pathname.startsWith(path);
          return (
            <Link
              key={href}
              href={path}
              aria-current={active ? "page" : undefined}
              className={cn(
                "border-b-[3px] pt-1 pb-1 transition-colors",
                active
                  ? "border-primary font-semibold text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </Link>
          );
        })}
    </nav>
  );
}
