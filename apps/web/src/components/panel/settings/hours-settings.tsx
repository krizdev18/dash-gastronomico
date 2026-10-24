"use client";

import { Copy, Plus, X } from "lucide-react";
import { useState } from "react";
import { saveHours } from "@/app/panel/local-actions";
import type { Local, OpeningHours } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useSave } from "./local-settings";
import { SettingsSection } from "./settings-section";

// La semana arranca el lunes; en los datos el domingo es 0.
const DAYS = [
  { day: 1, name: "Lunes" },
  { day: 2, name: "Martes" },
  { day: 3, name: "Miércoles" },
  { day: 4, name: "Jueves" },
  { day: 5, name: "Viernes" },
  { day: 6, name: "Sábado" },
  { day: 0, name: "Domingo" },
];

type Range = { opensAt: string; closesAt: string };
type Week = Record<number, Range[]>;

function toWeek(hours: OpeningHours[]): Week {
  const week: Week = Object.fromEntries(DAYS.map(({ day }) => [day, []]));
  for (const h of hours) week[h.dayOfWeek]!.push({ opensAt: h.opensAt, closesAt: h.closesAt });
  return week;
}

/**
 * Horarios de la semana, con varios turnos por día (mediodía y noche). La carta muestra si está
 * abierto y el agente responde con estos horarios.
 */
export function HoursSettings({ local }: { local: Local }) {
  const [week, setWeek] = useState(() => toWeek(local.openingHours));
  const save = useSave();
  const setDay = (day: number, ranges: Range[]) => setWeek({ ...week, [day]: ranges });

  return (
    <SettingsSection
      id="horarios"
      title="Horarios"
      description="Cuándo atendés. Un día puede tener más de un turno."
      onSubmit={() =>
        save.run(() =>
          saveHours(
            local.id,
            DAYS.flatMap(({ day }) => week[day]!.map((range) => ({ dayOfWeek: day, ...range }))),
          ),
        )
      }
      pending={save.pending}
      saved={save.saved}
      error={save.error}
    >
      <ul className="grid gap-2">
        {DAYS.map(({ day, name }) => {
          const ranges = week[day]!;
          const open = ranges.length > 0;
          return (
            <li
              key={day}
              aria-label={name}
              className={cn(
                "grid gap-2 rounded-xl border px-3 py-2.5 sm:grid-cols-[8rem_1fr_auto] sm:items-center",
                !open && "bg-muted/40",
              )}
            >
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={open}
                  onChange={() =>
                    setDay(day, open ? [] : [{ opensAt: "09:00", closesAt: "18:00" }])
                  }
                  className="size-4 accent-primary"
                />
                {name}
              </label>
              {open ? (
                <div className="flex flex-wrap items-center gap-2">
                  {ranges.map((range, i) => (
                    <span key={i} className="inline-flex items-center gap-1.5 text-sm">
                      <input
                        type="time"
                        aria-label={`${name}: abre`}
                        value={range.opensAt}
                        onChange={(event) =>
                          setDay(
                            day,
                            ranges.map((r, j) =>
                              j === i ? { ...r, opensAt: event.target.value } : r,
                            ),
                          )
                        }
                        className="h-9 rounded-lg border bg-background px-2 tabular-nums"
                      />
                      a
                      <input
                        type="time"
                        aria-label={`${name}: cierra`}
                        value={range.closesAt}
                        onChange={(event) =>
                          setDay(
                            day,
                            ranges.map((r, j) =>
                              j === i ? { ...r, closesAt: event.target.value } : r,
                            ),
                          )
                        }
                        className="h-9 rounded-lg border bg-background px-2 tabular-nums"
                      />
                      {ranges.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Sacar el turno ${i + 1} del ${name.toLowerCase()}`}
                          onClick={() =>
                            setDay(
                              day,
                              ranges.filter((_, j) => j !== i),
                            )
                          }
                          className="grid size-7 place-items-center rounded-full hover:bg-muted"
                        >
                          <X className="size-3.5" />
                        </button>
                      )}
                    </span>
                  ))}
                  {ranges.length < 3 && (
                    <button
                      type="button"
                      onClick={() =>
                        setDay(day, [...ranges, { opensAt: "20:00", closesAt: "23:30" }])
                      }
                      className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
                    >
                      <Plus aria-hidden className="size-3.5" />
                      Turno
                    </button>
                  )}
                </div>
              ) : (
                <span className="text-sm text-muted-foreground">Cerrado</span>
              )}
              {open && (
                <button
                  type="button"
                  onClick={() =>
                    setWeek(
                      Object.fromEntries(DAYS.map((d) => [d.day, ranges.map((r) => ({ ...r }))])),
                    )
                  }
                  className="inline-flex items-center gap-1 justify-self-start text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  <Copy aria-hidden className="size-3.5" />
                  Copiar a todos
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </SettingsSection>
  );
}
