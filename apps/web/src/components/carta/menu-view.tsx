"use client";

import { Plus } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { openingStatus, unitCents } from "@/lib/carta";
import { formatMoney } from "@/lib/menu-format";
import type { PublicMenu, PublicProduct } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useCart } from "./cart";
import { ProductSheet } from "./product-sheet";

const sectionId = (index: number) => `seccion-${index + 1}`;

/** Portada del local, índice de categorías y la carta. Tocar un producto abre su ficha. */
export function MenuView({ menu }: { menu: PublicMenu }) {
  const { categories } = menu;
  const [selected, setSelected] = useState<PublicProduct | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const { lines, store } = useCart();
  const inCart = new Map<string, number>();
  for (const line of lines)
    inCart.set(line.productId, (inCart.get(line.productId) ?? 0) + line.quantity);

  function open(product: PublicProduct) {
    setSelected(product);
    setSheetOpen(true);
  }

  /** Sin opciones, el "+" lo agrega directo; con opciones, abre la ficha para elegirlas. */
  function quickAdd(product: PublicProduct) {
    if (product.optionGroups.length > 0) return open(product);
    store.add({
      productId: product.id,
      name: product.name,
      quantity: 1,
      optionIds: [],
      optionNames: [],
      unitCents: unitCents(product, []),
    });
  }

  return (
    <>
      <Hero menu={menu} />
      <Marquee words={categories.map((category) => category.name)} />
      <CategoryNav names={categories.map((category) => category.name)} />

      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-4 pb-12">
        {categories.length === 0 && (
          <p className="mt-16 text-center text-lg text-muted-foreground">
            Estamos armando la carta. Volvé en un ratito.
          </p>
        )}
        {categories.map((category, index) => (
          <section
            key={category.id ?? "otros"}
            id={sectionId(index)}
            aria-labelledby={`${sectionId(index)}-titulo`}
            className="scroll-mt-20 pt-10"
          >
            <div className="flex items-end justify-between gap-4 border-t-2 border-foreground pt-3">
              <h2
                id={`${sectionId(index)}-titulo`}
                className="font-display text-4xl leading-none sm:text-5xl"
              >
                {category.name}
              </h2>
              <span aria-hidden className="font-mono text-sm text-muted-foreground tabular-nums">
                {String(index + 1).padStart(2, "0")}
              </span>
            </div>
            <ul className="mt-2 divide-y-2 divide-dashed divide-border">
              {category.products.map((product) => {
                const count = inCart.get(product.id) ?? 0;
                return (
                  <li key={product.id} className="flex items-start gap-3 py-4">
                    <button
                      type="button"
                      onClick={() => open(product)}
                      className="group min-w-0 flex-1 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="flex items-baseline gap-2">
                        <span className="text-lg leading-tight font-semibold text-pretty group-hover:text-primary-ink">
                          {product.name}
                        </span>
                        {count > 0 && (
                          <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 font-mono text-xs font-semibold text-primary-foreground tabular-nums">
                            ×{count}
                          </span>
                        )}
                        <span aria-hidden className="menu-leader" />
                        <span className="shrink-0 font-mono tabular-nums">
                          {formatMoney(product.price)}
                        </span>
                      </span>
                      {product.description && (
                        <span className="mt-1 line-clamp-2 block max-w-[52ch] text-sm text-pretty text-muted-foreground">
                          {product.description}
                        </span>
                      )}
                      {product.optionGroups.length > 0 && (
                        <span className="mt-1.5 block font-mono text-xs text-secondary-ink">
                          {product.optionGroups
                            .map((group) => group.name.toLowerCase())
                            .join(" · ")}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => quickAdd(product)}
                      aria-label={`Agregar ${product.name}`}
                      className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full border-2 border-foreground transition-colors hover:bg-foreground hover:text-background active:scale-95"
                    >
                      <Plus className="size-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        <p className="mt-16 text-center text-xs text-muted-foreground">
          Los precios pueden cambiar sin aviso. El total final te lo confirma el ticket.
        </p>
      </main>

      <ProductSheet product={selected} open={sheetOpen} onOpenChange={setSheetOpen} />
    </>
  );
}

const noop = () => () => {};

function Hero({ menu }: { menu: PublicMenu }) {
  const { local } = menu;
  const branding = local.branding;
  // El horario se calcula en el navegador, con la hora del local: en el servidor no se muestra.
  // Se guarda como texto ("1|Abierto · …") para que React lo compare por valor.
  const snapshot = useSyncExternalStore(
    noop,
    () => {
      const status = openingStatus(local.openingHours, local.timezone);
      return status ? `${status.open ? 1 : 0}|${status.text}` : "";
    },
    () => "",
  );
  const status = snapshot ? { open: snapshot[0] === "1", text: snapshot.slice(2) } : null;
  const modes = local.orderTypes.filter((type) => type !== "DINE_IN");

  return (
    <header className="mx-auto w-full max-w-2xl px-5 pt-6 pb-10">
      <div className="flex items-center justify-between gap-4">
        {branding?.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- el logo lo carga cada local
          <img src={branding.logoUrl} alt={local.name} className="h-12 w-auto" />
        ) : (
          <span className="font-display text-xl">{local.name}</span>
        )}
        {status && (
          <span className="inline-flex items-center gap-2 rounded-full border-2 border-border px-3 py-1.5 text-sm font-medium">
            <span
              aria-hidden
              className={cn(
                "size-2 rounded-full",
                status.open ? "bg-success" : "bg-muted-foreground",
              )}
            />
            {status.text}
          </span>
        )}
      </div>
      <h1 className="animate-carta-rise mt-14 font-display text-[clamp(3.5rem,17vw,7.5rem)] leading-[0.82] text-balance">
        {local.name}
      </h1>
      {branding?.tagline && (
        <p className="animate-carta-rise mt-4 text-xl text-primary-ink [animation-delay:120ms]">
          {branding.tagline}
        </p>
      )}
      <p className="animate-carta-rise mt-8 flex flex-wrap gap-2 font-mono text-[0.7rem] tracking-[0.08em] uppercase [animation-delay:220ms]">
        {modes.map((mode) => (
          <span key={mode} className="rounded-full bg-foreground px-3 py-1.5 text-background">
            {mode === "DELIVERY" ? "Envío a domicilio" : "Retiro en el local"}
          </span>
        ))}
        <span className="rounded-full border-2 border-foreground px-3 py-1">Pedí acá, sin app</span>
      </p>
    </header>
  );
}

/** Banda con las categorías que corre de costado: la carta "en movimiento". */
function Marquee({ words }: { words: string[] }) {
  const text = words.join("  ✳  ") + "  ✳  ";
  return (
    <div
      aria-hidden
      className="overflow-hidden bg-secondary py-3 text-secondary-foreground select-none"
    >
      <div className="flex w-max motion-safe:animate-[carta-marquee_38s_linear_infinite]">
        {[0, 1].map((copy) => (
          <span key={copy} className="font-display pr-0 text-2xl whitespace-pre">
            {text.repeat(3)}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Índice de categorías, fijo arriba. Marca la que se está viendo. */
function CategoryNav({ names }: { names: string[] }) {
  const [active, setActive] = useState(0);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const sections = names.map((_, index) => document.getElementById(sectionId(index)));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(sections.indexOf(entry.target as HTMLElement));
        }
      },
      // Cuenta la sección que cruza la franja de arriba de la pantalla.
      { rootMargin: "-20% 0px -75% 0px" },
    );
    for (const section of sections) if (section) observer.observe(section);
    return () => observer.disconnect();
  }, [names]);

  useEffect(() => {
    navRef.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [active]);

  return (
    <nav
      ref={navRef}
      aria-label="Categorías"
      className="sticky top-0 z-20 border-b-2 border-foreground bg-background/90 backdrop-blur"
    >
      <ul className="mx-auto flex max-w-2xl gap-1 scrollbar-none overflow-x-auto px-3 py-2">
        {names.map((name, index) => (
          <li key={name} data-index={index}>
            <a
              href={`#${sectionId(index)}`}
              aria-current={active === index ? "true" : undefined}
              className={cn(
                "block rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors",
                active === index ? "bg-foreground text-background" : "hover:bg-muted",
              )}
            >
              {name}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
