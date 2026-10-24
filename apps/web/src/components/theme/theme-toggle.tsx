"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import { THEME_KEY } from "./theme-script";

type Choice = "light" | "dark" | "system";

const OPTIONS: { value: Choice; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Modo claro", icon: Sun },
  { value: "dark", label: "Modo oscuro", icon: Moon },
  { value: "system", label: "Como el sistema", icon: Monitor },
];

const listeners = new Set<() => void>();
const media = () => window.matchMedia("(prefers-color-scheme: dark)");

function read(): Choice {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === "light" || saved === "dark" ? saved : "system";
  } catch {
    return "system";
  }
}

function apply(choice: Choice) {
  const dark = choice === "dark" || (choice === "system" && media().matches);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Si sigue al sistema y el sistema cambia (por ejemplo, al anochecer), se actualiza solo.
  const onSystem = () => read() === "system" && apply("system");
  media().addEventListener("change", onSystem);
  return () => {
    listeners.delete(listener);
    media().removeEventListener("change", onSystem);
  };
}

function choose(choice: Choice) {
  try {
    if (choice === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Sin almacenamiento: vale para esta página.
  }
  apply(choice);
  for (const listener of listeners) listener();
}

/** Selector de tema: claro, oscuro o como el sistema. */
export function ThemeToggle({ className }: { className?: string }) {
  // En el servidor no se sabe qué eligió: se muestra "sistema" hasta que carga.
  const current = useSyncExternalStore(subscribe, read, () => "system" as Choice);
  return (
    <div
      role="radiogroup"
      aria-label="Tema"
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full border bg-card p-0.5",
        className,
      )}
    >
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={current === value}
          aria-label={label}
          title={label}
          onClick={() => choose(value)}
          className={cn(
            "grid size-7 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground",
            current === value && "bg-muted text-foreground",
          )}
        >
          <Icon aria-hidden className="size-3.5" />
        </button>
      ))}
    </div>
  );
}
