"use client";

import { Dialog } from "@base-ui/react/dialog";
import { createContext, type ReactNode, type RefObject, use, useRef } from "react";
import { cn } from "@/lib/utils";

// Las hojas se abren en un portal; para que tomen los colores del local tienen que montarse dentro
// del contenedor que los define (la carta o el panel del local) y no en el <body>.
const PortalContext = createContext<RefObject<HTMLDivElement | null> | null>(null);

/** Contenedor donde se montan las hojas de lo que tiene adentro. */
export function SheetHost({
  children,
  ...props
}: { children: ReactNode } & React.HTMLAttributes<HTMLDivElement> & { "data-carta"?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref} {...props}>
      <PortalContext value={ref}>{children}</PortalContext>
    </div>
  );
}

/** Raíz de la carta: aplica el tema del local y es donde se montan las hojas. */
export function CartaRoot({ children }: { children: ReactNode }) {
  return (
    <SheetHost data-carta className="flex min-h-dvh flex-col bg-background text-foreground">
      {children}
    </SheetHost>
  );
}

/**
 * Hoja que sube desde abajo (en el celular ocupa el ancho; en la compu queda centrada).
 * Se cierra con Escape, tocando afuera o con el botón de cerrar; el foco queda adentro mientras está abierta.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const container = use(PortalContext);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal container={container ?? undefined}>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-foreground/45 transition-opacity duration-300 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-lg flex-col outline-none",
            "transition-transform duration-300 ease-out data-[ending-style]:translate-y-full data-[starting-style]:translate-y-full",
            "motion-reduce:transition-none",
            className,
          )}
        >
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          {description && (
            <Dialog.Description className="sr-only">{description}</Dialog.Description>
          )}
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export const SheetClose = Dialog.Close;
