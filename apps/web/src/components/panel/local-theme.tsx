import type { Local } from "@/lib/types";

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

/**
 * Aplica el color de marca del local como acento del panel (botones, subrayados, foco).
 * Solo afecta lo que está dentro de [data-local-theme], así la portada y el logo de Platón no cambian.
 * - El color se usa tal cual para rellenos; el texto encima es blanco o tinta según su luminosidad.
 * - Como texto (--primary-ink) se oscurece si hace falta, para leerse sobre el mantel; en modo oscuro,
 *   al revés: se aclara para leerse sobre la tinta.
 */
export function LocalTheme({ branding }: { branding: Local["branding"] }) {
  const color = branding?.primaryColor;
  // Se valida porque el valor termina dentro de un <style>: nada que no sea un hex de 6 dígitos.
  if (!color || !HEX_COLOR.test(color)) return null;
  const vars = [
    `--primary:${color}`,
    `--ring:${color}`,
    // Blanco si el color es oscuro (L < 0.62), tinta si es claro.
    `--primary-foreground:oklch(from ${color} clamp(0.18, (0.62 - l) * 1000, 1) 0 0)`,
    `--primary-ink:oklch(from ${color} min(l, 0.5) c h)`,
    `--accent:color-mix(in oklch, ${color} 10%, white)`,
  ];
  const dark = [
    `--primary-ink:oklch(from ${color} max(l, 0.74) c h)`,
    `--accent:color-mix(in oklch, ${color} 22%, #1f2128)`,
  ];
  return (
    <style>
      {`[data-local-theme]{${vars.join(";")}}.dark [data-local-theme]{${dark.join(";")}}`}
    </style>
  );
}
