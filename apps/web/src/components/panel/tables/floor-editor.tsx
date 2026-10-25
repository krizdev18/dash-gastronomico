"use client";

import {
  type Announcements,
  type CollisionDetection,
  closestCenter,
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
import { Trash2, Users, X } from "lucide-react";
import {
  type CSSProperties,
  type ReactNode,
  useId,
  useOptimistic,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import {
  createArea,
  createTable,
  deleteArea,
  deleteTable,
  placeTable,
  updateArea,
  updateTable,
} from "@/app/panel/table-actions";
import { ActionForm } from "@/components/panel/action-form";
import { HiddenFields } from "@/components/panel/hidden-fields";
import { SubmitButton } from "@/components/panel/submit-button";
import type { FloorTable, TableArea } from "@/lib/types";
import { cn } from "@/lib/utils";

const MAX_COLUMNS = 12;
const MOUSE = { activationConstraint: { distance: 6 } };
const TOUCH = { activationConstraint: { delay: 200, tolerance: 8 } };

type Move = { tableId: string; areaId: string; x: number; y: number };

const cellId = (areaId: string, x: number, y: number) => `${areaId}:${x}:${y}`;
function parseCell(id: unknown): Omit<Move, "tableId"> | null {
  const [areaId, x, y] = String(id).split(":");
  return areaId && x && y ? { areaId, x: Number(x), y: Number(y) } : null;
}

/** Lo mismo que hace la API: la mesa va a la celda y, si había otra, esa pasa a su lugar. */
function applyMove(areas: TableArea[], move: Move): TableArea[] {
  const from = areas.find((area) => area.tables.some((table) => table.id === move.tableId));
  const table = from?.tables.find((candidate) => candidate.id === move.tableId);
  if (!from || !table) return areas;
  const occupant = areas
    .find((area) => area.id === move.areaId)
    ?.tables.find((t) => t.x === move.x && t.y === move.y && t.id !== table.id);

  return areas.map((area) => {
    let tables = area.tables.filter(
      (t) => t.id !== table.id && (!occupant || t.id !== occupant.id),
    );
    if (area.id === move.areaId) tables = [...tables, { ...table, x: move.x, y: move.y }];
    if (occupant && area.id === from.id)
      tables = [...tables, { ...occupant, x: table.x, y: table.y }];
    return { ...area, tables };
  });
}

// Con mouse o dedo cuenta la celda bajo el puntero; con el teclado, la más cercana.
const collisionDetection: CollisionDetection = (args) =>
  args.pointerCoordinates ? pointerWithin(args) : closestCenter(args);

/** Con el teclado, las flechas saltan a la celda vecina en esa dirección. */
const cellByKeyboard: KeyboardCoordinateGetter = (event, { context }) => {
  const direction = {
    ArrowRight: [1, 0],
    ArrowLeft: [-1, 0],
    ArrowDown: [0, 1],
    ArrowUp: [0, -1],
  }[event.code];
  const { collisionRect, droppableRects, droppableContainers } = context;
  if (!direction || !collisionRect) return undefined;
  event.preventDefault();
  const [dx, dy] = direction as [number, number];
  const cx = collisionRect.left + collisionRect.width / 2;
  const cy = collisionRect.top + collisionRect.height / 2;
  let best: { left: number; top: number; width: number; height: number } | null = null;
  let bestDistance = Infinity;
  for (const container of droppableContainers.getEnabled()) {
    const rect = droppableRects.get(container.id);
    if (!rect) continue;
    const x = rect.left + rect.width / 2 - cx;
    const y = rect.top + rect.height / 2 - cy;
    // Solo hacia ese lado, y en la misma fila o columna (con un poco de margen).
    const along = x * dx + y * dy;
    const across = Math.abs(dx ? y : x);
    if (along <= 1 || across > rect.height / 2) continue;
    if (along < bestDistance) {
      bestDistance = along;
      best = rect;
    }
  }
  if (!best) return undefined;
  return {
    x: best.left + (best.width - collisionRect.width) / 2,
    y: best.top + (best.height - collisionRect.height) / 2,
  };
};

// En el HTML del servidor las mesas todavía no se arrastran: recién cuando carga el JavaScript.
const noop = () => () => {};
const useHydrated = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

/**
 * Editor del salón: cada sector es una cuadrícula y cada mesa se arrastra a su lugar, como está en
 * el local. El cambio se ve al instante; si la API lo rechaza, vuelve a como estaba.
 */
export function FloorEditor({ localId, areas }: { localId: string; areas: TableArea[] }) {
  const [floor, moveOptimistic] = useOptimistic(areas, applyMove);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const dndId = useId();
  const sensors = useSensors(
    useSensor(MouseSensor, MOUSE),
    useSensor(TouchSensor, TOUCH),
    // Con el teclado se levanta con espacio: Enter queda para elegir la mesa y editarla.
    useSensor(KeyboardSensor, {
      coordinateGetter: cellByKeyboard,
      keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space", "Enter"] },
    }),
  );

  const allTables = floor.flatMap((area) => area.tables);
  const nameOf = (id: unknown) => allTables.find((table) => table.id === id)?.name ?? "";
  const where = (id: unknown) => {
    const cell = parseCell(id);
    const area = floor.find((candidate) => candidate.id === cell?.areaId);
    return cell && area ? `${area.name}, fila ${cell.y + 1}, columna ${cell.x + 1}` : "";
  };
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Moviendo la mesa ${nameOf(active.id)}.`,
    onDragOver: ({ over }) => (over ? `Sobre ${where(over.id)}.` : "Fuera del salón."),
    onDragEnd: ({ active, over }) =>
      over
        ? `La mesa ${nameOf(active.id)} quedó en ${where(over.id)}.`
        : `La mesa ${nameOf(active.id)} quedó donde estaba.`,
    onDragCancel: ({ active }) => `Se canceló. La mesa ${nameOf(active.id)} quedó donde estaba.`,
  };

  function handleDragEnd({ active, over }: DragEndEvent) {
    setActiveId(null);
    const cell = parseCell(over?.id);
    const table = allTables.find((candidate) => candidate.id === active.id);
    if (!cell || !table) return;
    const area = floor.find((candidate) => candidate.tables.includes(table));
    if (area?.id === cell.areaId && table.x === cell.x && table.y === cell.y) return;
    setError(null);
    startTransition(async () => {
      moveOptimistic({ tableId: table.id, ...cell });
      const result = await placeTable(localId, table.id, cell);
      if (result?.error) setError(result.error);
    });
  }

  const active = allTables.find((table) => table.id === activeId) ?? null;

  return (
    <div className="grid gap-10">
      <DndContext
        id={dndId}
        sensors={sensors}
        collisionDetection={collisionDetection}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              "Para mover la mesa, apretá espacio. Con las flechas elegís la celda y con espacio la soltás. Escape cancela.",
          },
        }}
        onDragStart={({ active }) => setActiveId(String(active.id))}
        onDragCancel={() => setActiveId(null)}
        onDragEnd={handleDragEnd}
      >
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        {floor.map((area) => (
          <AreaEditor
            key={area.id}
            localId={localId}
            area={area}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        ))}
        <DragOverlay dropAnimation={null}>
          {active && <TableTile table={active} lifted />}
        </DragOverlay>
      </DndContext>

      <NewArea localId={localId} first={floor.length === 0} />
    </div>
  );
}

function AreaEditor({
  localId,
  area,
  selectedId,
  onSelect,
}: {
  localId: string;
  area: TableArea;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const id = useId();
  // Una fila de más al final, para poder agrandar el salón arrastrando una mesa ahí.
  const rows = Math.max(0, ...area.tables.map((table) => table.y)) + 2;
  const selected = area.tables.find((table) => table.id === selectedId) ?? null;
  const busy = area.tables.some((table) => table.session);

  return (
    <section aria-labelledby={`${id}-title`} className="grid gap-4 rounded-2xl border bg-card p-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id={`${id}-title`} className="font-display text-3xl leading-none">
          {area.name}
        </h2>
        <div className="flex flex-wrap items-end gap-2">
          {/* La key resetea los campos cuando el sector cambia desde otro lado. */}
          <ActionForm
            key={`${area.name}-${area.columns}`}
            action={updateArea}
            aria-label={`Editar el sector ${area.name}`}
            className="flex flex-wrap items-end gap-2"
          >
            <HiddenFields values={{ localId, areaId: area.id }} />
            <label className="grid gap-1 text-xs font-semibold">
              Nombre
              <input
                name="name"
                defaultValue={area.name}
                required
                maxLength={30}
                className="h-9 w-36 rounded-lg border bg-background px-2.5 text-sm font-normal outline-none focus:border-primary"
              />
            </label>
            <label className="grid gap-1 text-xs font-semibold">
              Columnas
              <select
                name="columns"
                defaultValue={area.columns}
                className="h-9 rounded-lg border bg-background px-2 text-sm font-normal outline-none focus:border-primary"
              >
                {Array.from({ length: MAX_COLUMNS }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <SubmitButton size="sm" variant="outline" className="h-9">
              Guardar
            </SubmitButton>
          </ActionForm>
          <ActionForm action={deleteArea} aria-label={`Borrar el sector ${area.name}`}>
            <HiddenFields values={{ localId, areaId: area.id }} />
            <SubmitButton
              size="sm"
              variant="ghost"
              className="h-9 text-muted-foreground hover:text-destructive"
              disabled={busy}
              title={busy ? "Hay mesas ocupadas" : undefined}
              confirm={`¿Borrar el sector ${area.name} con sus ${area.tables.length} mesas?`}
            >
              <Trash2 aria-hidden />
              Borrar sector
            </SubmitButton>
          </ActionForm>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div
          role="group"
          aria-label={`Cuadrícula del sector ${area.name}`}
          style={{ "--cols": area.columns } as CSSProperties}
          className="grid w-max grid-cols-[repeat(var(--cols),5.5rem)] gap-2 sm:grid-cols-[repeat(var(--cols),7rem)]"
        >
          {Array.from({ length: rows }, (_, y) =>
            Array.from({ length: area.columns }, (_, x) => {
              const table = area.tables.find((t) => t.x === x && t.y === y);
              return (
                <Cell key={cellId(area.id, x, y)} id={cellId(area.id, x, y)}>
                  {table && (
                    <DraggableTable
                      table={table}
                      selected={table.id === selectedId}
                      onSelect={() => onSelect(table.id === selectedId ? null : table.id)}
                    />
                  )}
                </Cell>
              );
            }),
          )}
        </div>
      </div>

      {selected ? (
        <TableEditor
          key={`${selected.id}-${selected.name}-${selected.seats}`}
          localId={localId}
          table={selected}
          onClose={() => onSelect(null)}
        />
      ) : (
        <ActionForm
          action={createTable}
          aria-label={`Agregar una mesa en ${area.name}`}
          className="flex flex-wrap items-end gap-2 border-t pt-4"
        >
          <HiddenFields values={{ localId, areaId: area.id }} />
          <label className="grid gap-1 text-xs font-semibold">
            Nombre <span className="font-normal text-muted-foreground">(opcional)</span>
            <input
              name="name"
              maxLength={30}
              placeholder="El número que sigue"
              className="h-9 w-44 rounded-lg border bg-background px-2.5 text-sm font-normal outline-none focus:border-primary"
            />
          </label>
          <label className="grid gap-1 text-xs font-semibold">
            Lugares
            <input
              name="seats"
              type="number"
              min={1}
              max={40}
              defaultValue={4}
              className="h-9 w-20 rounded-lg border bg-background px-2.5 text-sm font-normal outline-none focus:border-primary"
            />
          </label>
          <SubmitButton size="sm" className="h-9">
            Agregar mesa
          </SubmitButton>
          <p className="basis-full text-xs text-muted-foreground">
            Arrastrá las mesas para ubicarlas. Tocá una para cambiarle el nombre o los lugares.
          </p>
        </ActionForm>
      )}
    </section>
  );
}

function Cell({ id, children }: { id: string; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "grid h-24 place-items-stretch rounded-xl border border-dashed transition-colors sm:h-28",
        isOver ? "border-primary bg-accent" : "border-border/70",
      )}
    >
      {children}
    </div>
  );
}

function DraggableTable({
  table,
  selected,
  onSelect,
}: {
  table: FloorTable;
  selected: boolean;
  onSelect: () => void;
}) {
  const movable = useHydrated();
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: table.id,
    disabled: !movable,
  });
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...listeners}
      aria-describedby={movable ? attributes["aria-describedby"] : undefined}
      aria-roledescription={movable ? "mesa arrastrable" : undefined}
      aria-label={`Mesa ${table.name}, ${table.seats} lugares`}
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "touch-manipulation rounded-xl outline-none select-none focus-visible:ring-2 focus-visible:ring-primary",
        movable && "cursor-grab",
        isDragging && "opacity-40",
      )}
    >
      <TableTile table={table} selected={selected} />
    </button>
  );
}

function TableTile({
  table,
  selected = false,
  lifted = false,
}: {
  table: FloorTable;
  selected?: boolean;
  lifted?: boolean;
}) {
  return (
    <span
      className={cn(
        "flex size-full flex-col items-center justify-center gap-1 rounded-xl border-2 bg-background p-1",
        selected ? "border-primary bg-accent" : "border-foreground/80",
        lifted && "rotate-2 cursor-grabbing shadow-2xl ring-2 ring-primary/40",
      )}
    >
      <span className="font-display text-2xl leading-none">{table.name}</span>
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
        <Users aria-hidden className="size-3" />
        {table.seats}
      </span>
      {table.session && <span className="text-[10px] font-semibold text-primary-ink">Ocupada</span>}
    </span>
  );
}

function TableEditor({
  localId,
  table,
  onClose,
}: {
  localId: string;
  table: FloorTable;
  onClose: () => void;
}) {
  const ids = { localId, tableId: table.id };
  return (
    <div className="flex flex-wrap items-end gap-2 rounded-xl border-2 border-primary/40 bg-accent/50 p-3">
      <ActionForm
        action={updateTable}
        aria-label={`Editar la mesa ${table.name}`}
        className="flex flex-wrap items-end gap-2"
      >
        <HiddenFields values={ids} />
        <label className="grid gap-1 text-xs font-semibold">
          Nombre
          <input
            name="name"
            defaultValue={table.name}
            required
            maxLength={30}
            className="h-9 w-32 rounded-lg border bg-background px-2.5 text-sm font-normal outline-none focus:border-primary"
          />
        </label>
        <label className="grid gap-1 text-xs font-semibold">
          Lugares
          <input
            name="seats"
            type="number"
            min={1}
            max={40}
            defaultValue={table.seats}
            className="h-9 w-20 rounded-lg border bg-background px-2.5 text-sm font-normal outline-none focus:border-primary"
          />
        </label>
        <SubmitButton size="sm" className="h-9">
          Guardar mesa
        </SubmitButton>
      </ActionForm>
      <ActionForm action={deleteTable} aria-label={`Borrar la mesa ${table.name}`}>
        <HiddenFields values={ids} />
        <SubmitButton
          size="sm"
          variant="ghost"
          className="h-9 text-muted-foreground hover:text-destructive"
          disabled={!!table.session}
          title={table.session ? "Está ocupada" : undefined}
          confirm={`¿Borrar la mesa ${table.name}?`}
        >
          <Trash2 aria-hidden />
          Borrar
        </SubmitButton>
      </ActionForm>
      <button
        type="button"
        onClick={onClose}
        aria-label="Cerrar la edición de la mesa"
        className="ml-auto grid size-9 place-items-center rounded-full hover:bg-card"
      >
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}

function NewArea({ localId, first }: { localId: string; first: boolean }) {
  return (
    <section className="grid gap-3 rounded-2xl border border-dashed bg-card/50 p-5">
      <h2 className="font-display text-2xl">{first ? "Empezá por un sector" : "Otro sector"}</h2>
      <p className="text-sm text-muted-foreground">
        Por ejemplo: Salón, Vereda, Patio o Barra. Las columnas son el ancho de la cuadrícula donde
        ubicás las mesas.
      </p>
      <ActionForm
        action={createArea}
        aria-label="Agregar un sector"
        className="flex flex-wrap items-end gap-2"
      >
        <HiddenFields values={{ localId }} />
        <label className="grid gap-1 text-xs font-semibold">
          Nombre
          <input
            name="name"
            required
            maxLength={30}
            defaultValue={first ? "Salón" : ""}
            className="h-10 w-44 rounded-lg border bg-background px-3 text-sm font-normal outline-none focus:border-primary"
          />
        </label>
        <label className="grid gap-1 text-xs font-semibold">
          Columnas
          <select
            name="columns"
            defaultValue={6}
            className="h-10 rounded-lg border bg-background px-2 text-sm font-normal outline-none focus:border-primary"
          >
            {Array.from({ length: MAX_COLUMNS }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <SubmitButton size="lg" className="h-10 px-4">
          Agregar sector
        </SubmitButton>
      </ActionForm>
    </section>
  );
}
