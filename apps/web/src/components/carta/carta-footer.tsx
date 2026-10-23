import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Firma discreta al pie: la carta es del local; A Punto solo la hace andar.
 * En la carta deja lugar abajo para que la tira del ticket no tape nada.
 */
export function CartaFooter({ spaceForTicket = false }: { spaceForTicket?: boolean }) {
  return (
    <footer
      className={cn(
        "mx-auto w-full max-w-2xl px-5 text-center text-xs text-muted-foreground",
        spaceForTicket ? "pb-56" : "pb-10",
      )}
    >
      Carta y pedidos con{" "}
      <Link href="/" className="font-semibold text-foreground underline-offset-2 hover:underline">
        a punto.
      </Link>
    </footer>
  );
}
