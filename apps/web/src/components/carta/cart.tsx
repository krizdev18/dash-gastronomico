"use client";

import { createContext, type ReactNode, use, useState, useSyncExternalStore } from "react";

export type CartLine = {
  /** Mismo producto, mismas opciones y misma nota = misma línea (se suma la cantidad). */
  key: string;
  productId: string;
  name: string;
  quantity: number;
  optionIds: string[];
  /** "De avena · Grande", para mostrar sin volver a buscar en la carta. */
  optionNames: string[];
  /** Vista previa en centavos; la API recalcula al confirmar. */
  unitCents: number;
  notes?: string;
};

export type CartState = {
  lines: CartLine[];
  /** Sube con cada cosa que se agrega: el ticket lo usa para "imprimir" la línea nueva. */
  printed: number;
  lastKey: string | null;
};

const EMPTY: CartState = { lines: [], printed: 0, lastKey: null };

/**
 * Carrito de un local, guardado en el navegador: si el cliente cierra la pestaña o vuelve más
 * tarde, su pedido sigue ahí. Se sincroniza entre pestañas.
 */
function createCartStore(slug: string) {
  const storageKey = `apunto:carrito:${slug}`;
  let state: CartState | null = null;
  const listeners = new Set<() => void>();

  const read = (): CartState => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null") as CartLine[] | null;
      return Array.isArray(saved) ? { ...EMPTY, lines: saved } : EMPTY;
    } catch {
      return EMPTY;
    }
  };
  const set = (next: CartState) => {
    state = next;
    try {
      localStorage.setItem(storageKey, JSON.stringify(next.lines));
    } catch {
      // Sin almacenamiento (modo privado): el carrito vive mientras la pestaña esté abierta.
    }
    for (const listener of listeners) listener();
  };
  const get = () => (state ??= read());

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      const onStorage = (event: StorageEvent) => {
        if (event.key !== storageKey) return;
        state = read();
        listener();
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", onStorage);
      };
    },
    getSnapshot: get,
    getServerSnapshot: () => EMPTY,
    add(line: Omit<CartLine, "key">) {
      const key = [line.productId, [...line.optionIds].sort().join(","), line.notes ?? ""].join(
        "|",
      );
      const current = get();
      const existing = current.lines.find((candidate) => candidate.key === key);
      const lines = existing
        ? current.lines.map((candidate) =>
            candidate.key === key
              ? { ...candidate, quantity: Math.min(99, candidate.quantity + line.quantity) }
              : candidate,
          )
        : [...current.lines, { ...line, key }];
      set({ lines, printed: current.printed + 1, lastKey: key });
    },
    setQuantity(key: string, quantity: number) {
      const current = get();
      const lines =
        quantity <= 0
          ? current.lines.filter((line) => line.key !== key)
          : current.lines.map((line) =>
              line.key === key ? { ...line, quantity: Math.min(99, quantity) } : line,
            );
      set({ ...current, lines });
    },
    clear() {
      set(EMPTY);
    },
  };
}

type CartStore = ReturnType<typeof createCartStore>;
const CartContext = createContext<CartStore | null>(null);

export function CartProvider({ slug, children }: { slug: string; children: ReactNode }) {
  const [store] = useState(() => createCartStore(slug));
  return <CartContext value={store}>{children}</CartContext>;
}

export function useCart() {
  const store = use(CartContext);
  if (!store) throw new Error("useCart va dentro de <CartProvider>");
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot);
  const count = state.lines.reduce((sum, line) => sum + line.quantity, 0);
  const totalCents = state.lines.reduce((sum, line) => sum + line.unitCents * line.quantity, 0);
  return { ...state, count, totalCents, store };
}
