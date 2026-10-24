"use client";

import { MousePointer2, Plus, SlidersHorizontal, UtensilsCrossed, X } from "lucide-react";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Logo, LogoMark } from "@/components/brand/logo";
import { formatMoney } from "@/lib/menu-format";
import { cn } from "@/lib/utils";

/**
 * Demo animada del panel para la portada, armada como un video corto: placa de título, el panel
 * que aparece por partes y un cursor que marca un producto como agotado, carga uno nuevo y lo
 * vuelve a habilitar. No es interactiva ni llama a la API.
 */

type Target = "rest" | "toggle" | "new" | "name" | "price" | "save";
type Field = "empty" | "typing" | "done";

type Scene = {
  ms: number;
  /** Placa de título a pantalla completa, como los cortes de un video. */
  card: ReactNode | null;
  /** El panel ya apareció (sus partes entran escalonadas). */
  built: boolean;
  /** A dónde apunta el cursor; null lo oculta. */
  cursor: Target | null;
  press: boolean;
  capuccinoOff: boolean;
  sheet: boolean;
  name: Field;
  price: Field;
  withTorta: boolean;
  toast: string | null;
};

const initial: Omit<Scene, "ms"> = {
  card: null,
  built: false,
  cursor: null,
  press: false,
  capuccinoOff: false,
  sheet: false,
  name: "empty",
  price: "empty",
  withTorta: false,
  toast: null,
};

const introCard = (
  <>
    Tu carta, <span className="text-primary">en vivo.</span>
  </>
);
const outroCard = (
  <>
    Y el agente de WhatsApp <span className="text-primary">ya lo sabe.</span>
  </>
);

/** Cada paso cambia solo lo que indica sobre el anterior; `press` dura un solo paso. */
const patches: (Partial<Scene> & { ms: number })[] = [
  { ms: 2600, card: introCard },
  { ms: 2600, card: null, built: true },
  { ms: 500, cursor: "rest" },
  { ms: 1000, cursor: "toggle" },
  { ms: 260, press: true },
  { ms: 1800, capuccinoOff: true, toast: "Capuccino marcado como agotado" },
  { ms: 1000, toast: null, cursor: "new" },
  { ms: 260, press: true },
  { ms: 700, sheet: true },
  { ms: 700, cursor: "name" },
  { ms: 200, press: true },
  { ms: 1300, name: "typing" },
  { ms: 700, name: "done", cursor: "price" },
  { ms: 200, press: true },
  { ms: 900, price: "typing" },
  { ms: 800, price: "done", cursor: "save" },
  { ms: 260, press: true },
  { ms: 2300, sheet: false, withTorta: true, toast: "Torta Vasca ya está en la carta" },
  { ms: 1000, toast: null, cursor: "toggle" },
  { ms: 260, press: true },
  { ms: 1900, capuccinoOff: false, toast: "Capuccino disponible de nuevo" },
  { ms: 2800, toast: null, cursor: null, card: outroCard },
  // Detrás de la placa vuelve todo al principio, así el loop no se nota.
  { ms: 400, ...initial, card: outroCard },
];

const scenes = patches.reduce<Scene[]>((acc, patch) => {
  const prev = acc.at(-1) ?? { ...initial, ms: 0 };
  acc.push({ ...prev, press: false, ...patch });
  return acc;
}, []);

type DemoProduct = {
  name: string;
  description: string;
  price: number;
  tags: string[];
  off?: boolean;
  isNew?: boolean;
};

export function PanelDemo() {
  const [step, setStep] = useState(0);
  const [running, setRunning] = useState(false);
  const [clicks, setClicks] = useState(0);
  const frameRef = useRef<HTMLDivElement>(null);
  const [cursorAt, setCursorAt] = useState({ x: 0, y: 0 });

  const scene = scenes[step];
  // La placa conserva su último título mientras se desvanece.
  const card = scenes.slice(0, step + 1).findLast((s) => s.card)?.card ?? introCard;

  // Arranca cuando la demo entra en pantalla y se pausa cuando sale.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const observer = new IntersectionObserver(([entry]) => setRunning(entry.isIntersecting), {
      threshold: 0.3,
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => {
      setStep((s) => (s + 1) % scenes.length);
      if (scenes[(step + 1) % scenes.length].press) setClicks((c) => c + 1);
    }, scene.ms);
    return () => clearTimeout(timer);
  }, [running, step, scene.ms]);

  // El cursor apunta al centro del elemento de turno; se recalcula si cambia el layout.
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame || !scene.cursor) return;
    const place = () => {
      const target = frame.querySelector(`[data-demo-target="${scene.cursor}"]`);
      if (!target) return;
      const f = frame.getBoundingClientRect();
      const t = target.getBoundingClientRect();
      setCursorAt({ x: t.left - f.left + t.width / 2, y: t.top - f.top + t.height / 2 });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [step, scene.cursor]);

  const pressing = (name: Target) => scene.press && scene.cursor === name;

  const products: DemoProduct[] = [
    ...(scene.withTorta
      ? [
          {
            name: "Torta Vasca",
            description: "Cremosa, con el centro apenas cocido.",
            price: 15000,
            tags: [],
            isNew: true,
          },
        ]
      : []),
    {
      name: "Capuccino",
      description: "Doble shot con leche texturizada.",
      price: 5500,
      tags: ["Tamaño", "Leche"],
      off: scene.capuccinoOff,
    },
    {
      name: "Bun de Pollo Crispy",
      description: "Brioche, pollo crocante y slaw.",
      price: 14500,
      tags: [],
    },
    {
      name: "Avocado Toast",
      description: "Masa madre, palta y semillas.",
      price: 9500,
      tags: ["Extras"],
    },
    {
      name: "Flat White",
      description: "Ristretto doble, poca espuma.",
      price: 5500,
      tags: ["Leche"],
    },
  ];
  const total = 24 + (scene.withTorta ? 1 : 0);
  const soldOut = scene.capuccinoOff ? 1 : 0;

  return (
    <div
      role="img"
      aria-label="Demostración animada del panel: se marca un producto como agotado, se carga uno nuevo y se vuelve a habilitar."
      className="relative mx-auto w-full max-w-5xl"
    >
      <div
        aria-hidden
        className="absolute -inset-x-6 -inset-y-4 -z-10 rounded-[2.5rem] bg-accent"
      />

      <div
        ref={frameRef}
        inert
        className="relative overflow-hidden rounded-3xl border bg-background shadow-xl shadow-black/5 select-none"
      >
        {/* Barra del navegador. */}
        <div className="flex items-center gap-3 border-b bg-card px-4 py-2.5">
          <span className="flex gap-1.5">
            <span className="size-2.5 rounded-full bg-foreground/15" />
            <span className="size-2.5 rounded-full bg-foreground/15" />
            <span className="size-2.5 rounded-full bg-foreground/15" />
          </span>
          <span className="mx-auto rounded-full bg-muted px-4 py-1 font-mono text-[11px] text-muted-foreground">
            holaplaton.com/panel/kaido/carta
          </span>
          <span className="w-10" />
        </div>

        <div className="relative">
          {/* Encabezado del panel. */}
          <Reveal shown={scene.built} order={0}>
            <div className="flex items-center gap-3 border-b px-4 py-3 sm:px-6">
              <Logo compact />
              <span className="hidden h-7 w-px bg-border sm:block" />
              <span className="grid size-8 place-items-center rounded-full bg-primary text-base font-bold text-primary-foreground">
                K
              </span>
              <span className="grid text-sm leading-tight">
                <span className="font-medium">Kaidō Café</span>
                <span className="text-xs text-muted-foreground">Café de especialidad</span>
              </span>
              <span className="ml-auto hidden gap-1 rounded-full border bg-card p-1 text-xs sm:flex">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1 font-semibold text-primary-foreground">
                  <UtensilsCrossed className="size-3.5" />
                  Carta
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-muted-foreground">
                  <SlidersHorizontal className="size-3.5" />
                  Opciones
                </span>
              </span>
            </div>
          </Reveal>

          <div className="grid gap-5 px-4 py-6 sm:px-6">
            <Reveal shown={scene.built} order={1}>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
                    Carta
                  </p>
                  <p className="font-display text-3xl leading-none sm:text-4xl">
                    Tu carta, <span className="text-primary-ink">en vivo.</span>
                  </p>
                </div>
                <span
                  data-demo-target="new"
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-transform duration-150",
                    pressing("new") && "scale-95",
                  )}
                >
                  <Plus className="size-4" />
                  Nuevo producto
                </span>
              </div>
            </Reveal>

            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <Reveal shown={scene.built} order={2}>
                <DemoStat label="Productos" value={total} counting={scene.built} />
              </Reveal>
              <Reveal shown={scene.built} order={3}>
                <DemoStat
                  label="Disponibles"
                  value={total - soldOut}
                  counting={scene.built}
                  tone="success"
                />
              </Reveal>
              <Reveal shown={scene.built} order={4}>
                <DemoStat
                  label="Agotados"
                  value={soldOut}
                  counting={scene.built}
                  tone={soldOut ? "destructive" : "default"}
                />
              </Reveal>
            </div>

            <Reveal shown={scene.built} order={5}>
              <div className="flex items-center gap-3 border-b pb-2">
                <span className="font-display text-2xl leading-none">Destacados</span>
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">
                  {products.length} productos
                </span>
              </div>
            </Reveal>

            <ul className="grid h-[22rem] grid-cols-1 content-start gap-3 overflow-hidden md:h-[17.5rem] md:grid-cols-2">
              {products.map((product, i) => (
                <Reveal key={product.name} as="li" shown={scene.built} order={6 + i}>
                  <DemoCard
                    product={product}
                    pressing={pressing("toggle") && product.name === "Capuccino"}
                    target={product.name === "Capuccino" ? "toggle" : undefined}
                  />
                </Reveal>
              ))}
            </ul>
          </div>

          {/* Formulario de producto nuevo, que entra desde la derecha. */}
          <div
            className={cn(
              "absolute inset-0 bg-foreground/15 transition-opacity duration-500",
              scene.sheet ? "opacity-100" : "opacity-0",
            )}
          />
          <div
            className={cn(
              "absolute inset-y-0 right-0 flex w-full flex-col gap-4 border-l bg-card p-5 shadow-2xl transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:w-80",
              scene.sheet ? "translate-x-0" : "translate-x-full",
            )}
          >
            <div className="flex items-center justify-between">
              <p className="font-display text-2xl leading-none">Nuevo producto</p>
              <X className="size-4 text-muted-foreground" />
            </div>
            <DemoField label="Nombre" target="name" active={scene.cursor === "name"}>
              <Typed
                key={scene.name}
                text="Torta Vasca"
                state={scene.name}
                placeholder="Ej. Medialuna"
              />
            </DemoField>
            <DemoField label="Precio" target="price" active={scene.cursor === "price"}>
              <span className="text-muted-foreground">$&nbsp;</span>
              <Typed key={scene.price} text="15.000" state={scene.price} placeholder="0" />
            </DemoField>
            <DemoField label="Categoría">
              <span>Destacados</span>
            </DemoField>
            <span className="flex items-center justify-between text-sm">
              Disponible
              <span className="flex h-5 w-9 items-center justify-end rounded-full bg-success p-0.5">
                <span className="size-4 rounded-full bg-white" />
              </span>
            </span>
            <span
              data-demo-target="save"
              className={cn(
                "mt-auto rounded-lg bg-primary py-2.5 text-center text-sm font-semibold text-primary-foreground transition-transform duration-150",
                pressing("save") && "scale-95",
              )}
            >
              Guardar producto
            </span>
          </div>
        </div>

        {/* Aviso de cambio guardado. */}
        {scene.toast && (
          <div
            key={scene.toast}
            className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border bg-popover px-4 py-2 text-xs whitespace-nowrap shadow-lg animate-in fade-in slide-in-from-bottom-3 duration-300 sm:text-sm"
          >
            <span className="size-2 rounded-full bg-success" />
            {scene.toast}
          </div>
        )}

        {/* Punto de reposo del cursor, abajo a la derecha. */}
        <span data-demo-target="rest" className="absolute right-[12%] bottom-[18%] size-px" />

        {/* Cursor y onda del clic. */}
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute top-0 left-0 transition-[translate,opacity] duration-[900ms] ease-[cubic-bezier(0.65,0,0.35,1)]",
            scene.cursor ? "opacity-100" : "opacity-0",
          )}
          style={{ translate: `${cursorAt.x}px ${cursorAt.y}px` }}
        >
          {clicks > 0 && (
            <span
              key={clicks}
              className="absolute -top-5 -left-5 size-10 rounded-full bg-primary/50 animate-[demo-ripple_600ms_ease-out_forwards]"
            />
          )}
          <MousePointer2
            className={cn(
              "absolute -top-[3px] -left-1 size-6 fill-foreground text-background drop-shadow-lg transition-transform duration-150",
              scene.press && "scale-85",
            )}
          />
        </span>

        {/* Placas de título entre escenas. */}
        <div
          className={cn(
            "absolute inset-0 grid place-items-center bg-foreground px-6 text-center text-background transition-opacity duration-500",
            scene.card ? "opacity-100" : "opacity-0",
          )}
        >
          <div
            key={card === introCard ? "intro" : "outro"}
            className="grid justify-items-center gap-5 animate-in fade-in slide-in-from-bottom-6 duration-700"
          >
            <LogoMark className="size-12" />
            <p className="max-w-xl font-display text-4xl leading-[1.05] sm:text-6xl">{card}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Aparece subiendo y escalonado según `order`; al ocultarse lo hace todo junto. */
function Reveal({
  shown,
  order,
  as: Tag = "div",
  children,
}: {
  shown: boolean;
  order: number;
  as?: "div" | "li";
  children: ReactNode;
}) {
  return (
    <Tag
      className={cn(
        "transition-[opacity,translate] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]",
        shown ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0",
      )}
      style={{ transitionDelay: shown ? `${order * 110}ms` : "0ms" }}
    >
      {children}
    </Tag>
  );
}

/** Texto que se escribe letra por letra mientras `state` es "typing" (se monta de nuevo en cada estado). */
function Typed({ text, state, placeholder }: { text: string; state: Field; placeholder: string }) {
  const [chars, setChars] = useState(0);

  useEffect(() => {
    if (state !== "typing") return;
    const timer = setInterval(() => setChars((c) => Math.min(c + 1, text.length)), 85);
    return () => clearInterval(timer);
  }, [state, text]);

  if (state === "empty") return <span className="text-muted-foreground/70">{placeholder}</span>;
  return (
    <span>
      {state === "done" ? text : text.slice(0, chars)}
      {state === "typing" && (
        <span className="ml-px inline-block h-4 w-px translate-y-0.5 animate-pulse bg-foreground" />
      )}
    </span>
  );
}

function DemoField({
  label,
  target,
  active = false,
  children,
}: {
  label: string;
  target?: Target;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <span className="grid gap-1.5 text-sm">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <span
        data-demo-target={target}
        className={cn(
          "flex h-9 items-center rounded-lg border bg-background px-3 transition-shadow duration-300",
          active && "border-primary ring-3 ring-primary/20",
        )}
      >
        {children}
      </span>
    </span>
  );
}

function DemoStat({
  label,
  value,
  counting,
  tone = "default",
}: {
  label: string;
  value: number;
  counting: boolean;
  tone?: "default" | "success" | "destructive";
}) {
  return (
    <div className="grid gap-1 rounded-2xl border bg-card p-3 sm:p-4">
      <span className="text-[11px] text-muted-foreground sm:text-xs">{label}</span>
      <CountUp
        key={counting ? "on" : "off"}
        value={value}
        running={counting}
        className={cn(
          "font-display text-3xl leading-none sm:text-4xl",
          tone === "success" && "text-success",
          tone === "destructive" && "text-destructive",
        )}
      />
    </div>
  );
}

/** Cuenta desde 0 cuando arranca (se monta de nuevo); después, cada cambio entra con un pequeño salto. */
function CountUp({
  value,
  running,
  className,
}: {
  value: number;
  running: boolean;
  className?: string;
}) {
  const [shown, setShown] = useState(0);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    if (!running) return;
    let frame = 0;
    const start = performance.now() + 400;
    const tick = (now: number) => {
      const p = Math.min(Math.max((now - start) / 900, 0), 1);
      setShown(Math.round(value * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(tick);
      else setSettled(true);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // Solo cuenta al aparecer; los cambios posteriores los muestra directo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);

  const display = settled ? value : shown;
  return (
    <span
      key={settled ? value : "counting"}
      className={cn(className, settled && "animate-in fade-in slide-in-from-bottom-2 duration-300")}
    >
      {display}
    </span>
  );
}

function DemoCard({
  product,
  pressing,
  target,
}: {
  product: DemoProduct;
  pressing: boolean;
  target?: Target;
}) {
  return (
    <div
      className={cn(
        "flex gap-3 rounded-2xl border bg-card/80 p-3 transition-colors duration-500",
        product.off && "bg-card/40",
        product.isNew &&
          "border-primary/60 ring-4 ring-primary/10 animate-in fade-in zoom-in-95 duration-500",
      )}
    >
      <span
        className={cn(
          "grid size-16 shrink-0 place-items-center rounded-xl bg-accent font-display text-3xl text-primary-ink transition-[opacity,filter] duration-500",
          product.off && "opacity-50 grayscale",
        )}
      >
        {product.name.charAt(0)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex items-start justify-between gap-2">
          <span className="min-w-0">
            <span
              className={cn(
                "block truncate text-sm font-medium",
                product.off && "text-muted-foreground",
              )}
            >
              {product.name}
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              {product.description}
            </span>
          </span>
          <span className="font-display text-xl leading-none whitespace-nowrap text-primary-ink">
            {formatMoney(product.price)}
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-1 text-[11px]">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium",
              product.off ? "bg-destructive/15 text-destructive" : "bg-success/15 text-success",
            )}
          >
            <span
              className={cn("size-1.5 rounded-full", product.off ? "bg-destructive" : "bg-success")}
            />
            {product.off ? "Agotado" : product.isNew ? "Nuevo" : "Disponible"}
          </span>
          {product.tags.map((tag) => (
            <span key={tag} className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
              {tag}
            </span>
          ))}
          <span
            data-demo-target={target}
            className={cn(
              "ml-auto rounded-md border px-2 py-0.5 text-muted-foreground transition-transform duration-150",
              pressing && "scale-90 bg-muted",
            )}
          >
            {product.off ? "Marcar disponible" : "Marcar agotado"}
          </span>
        </span>
      </span>
    </div>
  );
}
