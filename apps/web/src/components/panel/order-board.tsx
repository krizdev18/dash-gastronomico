"use client";

import {
  type Announcements,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  type KeyboardEvent,
  type ReactNode,
  useId,
  useOptimistic,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { moveOrder } from "@/app/panel/actions";
import type { BoardColumn } from "@/lib/types";
import { cn } from "@/lib/utils";

export type BoardColumnInfo = { id: BoardColumn; title: string; empty: string };
export type BoardItem = {
  id: string;
  /** "Pedido 1042 de Sofía": nombre de la tarjeta para lectores de pantalla y tests. */
  label: string;
  column: BoardColumn;
  reachableColumns: BoardColumn[];
  /** Movido en pantalla, esperando que la API lo confirme. */
  saving?: boolean;
};

// Con el mouse, arrastrar recién empieza al moverse unos píxeles: así un clic en "Rechazar" o en
// el teléfono sigue siendo un clic. En pantallas táctiles hay que mantener apretado, para no
// confundir el arrastre con el scroll.
const MOUSE = { activationConstraint: { distance: 6 } };
const TOUCH = { activationConstraint: { delay: 200, tolerance: 8 } };

// Cuenta solo la columna que está justo debajo: con mouse o dedo, la del puntero; con el teclado,
// la del centro de la tarjeta. Así soltar sobre una columna no permitida no hace nada, y la tarjeta
// recién levantada no "toca" la columna de al lado por superponerse un poco con ella.
const collisionDetection: CollisionDetection = (args) => {
  if (args.pointerCoordinates) return pointerWithin(args);
  const { left, top, width } = args.collisionRect;
  return pointerWithin({ ...args, pointerCoordinates: { x: left + width / 2, y: top + 8 } });
};

/** Con el teclado, las flechas saltan de una columna habilitada a la siguiente. */
const columnByKeyboard: KeyboardCoordinateGetter = (event, { context }) => {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.code];
  const { collisionRect, droppableRects, droppableContainers } = context;
  if (!step || !collisionRect) return undefined;
  event.preventDefault();

  const center = collisionRect.left + collisionRect.width / 2;
  const rects = droppableContainers
    .getEnabled()
    .flatMap((container) => droppableRects.get(container.id) ?? [])
    .sort((a, b) => a.left - b.left);
  const target =
    step > 0
      ? rects.find((rect) => rect.left + rect.width / 2 > center + 1)
      : rects.findLast((rect) => rect.left + rect.width / 2 < center - 1);
  if (!target) return undefined;
  return { x: target.left + (target.width - collisionRect.width) / 2, y: target.top + 16 };
};

/**
 * Tablero de pedidos como una comanda: cada tarjeta se arrastra a la columna que sigue.
 * Las tarjetas llegan ya armadas desde el servidor (`cards`); acá solo se ubican y se mueven.
 * El cambio se ve al instante y, si la API lo rechaza (otro lo movió antes), vuelve a su lugar.
 */
export function OrderBoard({
  localId,
  columns,
  items,
  cards,
}: {
  localId: string;
  columns: BoardColumnInfo[];
  items: BoardItem[];
  cards: Record<string, ReactNode>;
}) {
  const [board, moveOptimistic] = useOptimistic(
    items,
    (state, { id, column }: { id: string; column: BoardColumn }) =>
      state.map((item) => (item.id === id ? { ...item, column, saving: true } : item)),
  );
  // Id estable entre servidor y cliente para los textos de ayuda (si no, hay error de hidratación).
  const dndId = useId();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const sensors = useSensors(
    useSensor(MouseSensor, MOUSE),
    useSensor(TouchSensor, TOUCH),
    useSensor(KeyboardSensor, { coordinateGetter: columnByKeyboard }),
  );

  const active = board.find((item) => item.id === activeId) ?? null;
  const titleOf = (id: unknown) => columns.find((column) => column.id === id)?.title ?? "";
  const labelOf = (id: unknown) => board.find((item) => item.id === id)?.label ?? "Pedido";

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Moviendo ${labelOf(active.id)}.`,
    onDragOver: ({ over }) => (over ? `Sobre ${titleOf(over.id)}.` : "Fuera de las columnas."),
    onDragEnd: ({ active, over }) =>
      over
        ? `${labelOf(active.id)} pasó a ${titleOf(over.id)}.`
        : `${labelOf(active.id)} quedó donde estaba.`,
    onDragCancel: ({ active }) => `Se canceló. ${labelOf(active.id)} quedó donde estaba.`,
  };

  function handleDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    const item = board.find((candidate) => candidate.id === active.id);
    const column = over?.id as BoardColumn | undefined;
    if (!item || !column || !item.reachableColumns.includes(column)) return;
    setError(null);
    startTransition(async () => {
      moveOptimistic({ id: item.id, column });
      const result = await moveOrder(localId, item.id, column);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <DndContext
      id={dndId}
      sensors={sensors}
      collisionDetection={collisionDetection}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            "Para mover el pedido, apretá espacio. Con las flechas elegís la columna y con espacio lo soltás. Escape cancela.",
        },
      }}
      onDragStart={({ active }) => setActiveId(String(active.id))}
      onDragCancel={() => setActiveId(null)}
      onDragEnd={handleDragEnd}
    >
      {error && (
        <p
          role="alert"
          className="mb-3 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 xl:mx-0 xl:grid xl:grid-cols-5 xl:overflow-visible xl:px-0">
        {columns.map((column) => {
          const list = board.filter((item) => item.column === column.id);
          // Los entregados, del más reciente al más viejo; el resto, por orden de llegada.
          if (column.id === "delivered") list.reverse();
          return (
            <Column
              key={column.id}
              column={column}
              count={list.length}
              dragging={active !== null}
              allowed={active?.reachableColumns.includes(column.id) ?? false}
            >
              {list.length === 0 ? (
                <p className="px-1 pb-2 text-sm text-muted-foreground">{column.empty}</p>
              ) : (
                <ul className="grid gap-3">
                  {list.map((item) => (
                    <Card key={item.id} item={item}>
                      {cards[item.id]}
                    </Card>
                  ))}
                </ul>
              )}
            </Column>
          );
        })}
      </div>
      <DragOverlay dropAnimation={null}>
        {active && (
          <div className="cursor-grabbing rounded-xl shadow-2xl ring-2 ring-primary/40 rotate-2">
            {cards[active.id]}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

function Column({
  column,
  count,
  dragging,
  allowed,
  children,
}: {
  column: BoardColumnInfo;
  count: number;
  dragging: boolean;
  allowed: boolean;
  children: ReactNode;
}) {
  // Mientras se arrastra, solo aceptan el pedido las columnas a las que puede ir.
  const { setNodeRef, isOver } = useDroppable({ id: column.id, disabled: dragging && !allowed });
  return (
    <section
      ref={setNodeRef}
      aria-label={column.title}
      className={cn(
        "grid min-h-48 w-72 shrink-0 snap-start content-start gap-3 rounded-2xl border p-3 transition-[opacity,background-color,border-color] xl:w-auto",
        column.id === "pending" && count > 0 ? "border-primary/40 bg-accent" : "bg-muted/40",
        dragging && allowed && "border-dashed border-primary",
        dragging && !allowed && "opacity-50",
        isOver && allowed && "bg-accent",
      )}
    >
      <div className="flex items-center justify-between px-1">
        <h2 className="font-semibold">{column.title}</h2>
        <span className="rounded-full bg-card px-2 py-0.5 text-xs font-semibold tabular-nums">
          {count}
        </span>
      </div>
      {children}
    </section>
  );
}

// En el HTML del servidor la tarjeta todavía no se puede arrastrar: recién cuando carga el JavaScript.
const noop = () => () => {};
const useHydrated = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

function Card({ item, children }: { item: BoardItem; children: ReactNode }) {
  // Mientras se guarda un movimiento, la tarjeta espera: arrastrarla de nuevo usaría datos viejos.
  const movable = useHydrated() && !item.saving && item.reachableColumns.length > 0;
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: item.id,
    disabled: !movable,
  });

  // El teclado solo arrastra con el foco en la tarjeta: un Enter sobre "Rechazar" es un clic.
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.target === event.currentTarget) listeners?.onKeyDown?.(event);
  };

  return (
    <li
      ref={setNodeRef}
      {...listeners}
      onKeyDown={onKeyDown}
      aria-label={item.label}
      aria-busy={item.saving || undefined}
      aria-describedby={movable ? attributes["aria-describedby"] : undefined}
      aria-roledescription={movable ? "pedido arrastrable" : undefined}
      tabIndex={movable ? 0 : undefined}
      className={cn(
        "touch-manipulation rounded-xl outline-none select-none focus-visible:ring-2 focus-visible:ring-primary",
        movable && "cursor-grab",
        isDragging && "opacity-40",
        item.saving && "animate-pulse",
      )}
    >
      {children}
    </li>
  );
}
