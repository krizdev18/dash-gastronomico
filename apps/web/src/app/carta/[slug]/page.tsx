import type { Metadata } from "next";
import { Suspense } from "react";
import { CartProvider } from "@/components/carta/cart";
import { CartaFooter } from "@/components/carta/carta-footer";
import { CartaTheme } from "@/components/carta/carta-theme";
import { MenuView } from "@/components/carta/menu-view";
import { CartaRoot } from "@/components/carta/sheet";
import { Ticket } from "@/components/carta/ticket";
import { publicApiGet } from "@/lib/api";
import type { PublicMenu } from "@/lib/types";

const getMenu = (slug: string) => publicApiGet<PublicMenu>(`/menu/${encodeURIComponent(slug)}`);

export async function generateMetadata({ params }: PageProps<"/carta/[slug]">): Promise<Metadata> {
  const { local } = await getMenu((await params).slug);
  return {
    title: `${local.name} · Carta y pedidos`,
    description: local.branding?.tagline ?? `Pedí online en ${local.name}.`,
  };
}

/** Carta online del local: la ven los clientes, sin login, y piden desde acá. */
export default function CartaPage({ params }: PageProps<"/carta/[slug]">) {
  return (
    <Suspense fallback={<CartaSkeleton />}>
      <Carta params={params} />
    </Suspense>
  );
}

async function Carta({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const menu = await getMenu(slug);
  const orderTypes = menu.local.orderTypes.filter(
    (type): type is "DELIVERY" | "TAKEAWAY" => type !== "DINE_IN",
  );
  return (
    <CartaRoot>
      <CartaTheme branding={menu.local.branding} />
      <CartProvider slug={slug}>
        <MenuView menu={menu} />
        <CartaFooter spaceForTicket />
        <Ticket
          slug={slug}
          localName={menu.local.name}
          orderTypes={orderTypes}
          whatsappPhone={menu.local.whatsappPhone}
        />
      </CartProvider>
    </CartaRoot>
  );
}

function CartaSkeleton() {
  return (
    <div className="mx-auto grid w-full max-w-2xl gap-6 px-5 pt-20">
      <div className="h-24 w-3/4 animate-pulse rounded-2xl bg-muted" />
      <div className="h-6 w-1/2 animate-pulse rounded-full bg-muted" />
      <div className="mt-10 h-64 animate-pulse rounded-2xl bg-muted" />
    </div>
  );
}
