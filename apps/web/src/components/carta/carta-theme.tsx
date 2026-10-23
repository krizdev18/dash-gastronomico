import type { CartaBranding } from "@/lib/types";

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const hex = (value: string | undefined) => (value && HEX_COLOR.test(value) ? value : undefined);

/**
 * La carta se viste con la identidad del local (no con la de A Punto): su fondo, su color y su
 * segundo color. Todo se deriva de esos tres valores, así cualquier local queda bien sin diseñarlo.
 * Los colores se validan porque terminan dentro de un <style>.
 */
export function CartaTheme({ branding }: { branding: CartaBranding | null }) {
  const primary = hex(branding?.primaryColor) ?? "#16181d";
  const secondary = hex(branding?.secondaryColor) ?? primary;
  const paper = hex(branding?.backgroundColor) ?? "#f4f3ef";
  // Tinta: casi negra, con un poco del color del local para que no sea un negro frío.
  const ink = `color-mix(in oklch, ${primary} 22%, #16181d)`;
  const vars = [
    `--background:${paper}`,
    `--foreground:${ink}`,
    `--card:color-mix(in oklch, ${paper} 30%, white)`,
    `--card-foreground:${ink}`,
    `--popover:color-mix(in oklch, ${paper} 30%, white)`,
    `--popover-foreground:${ink}`,
    `--muted:color-mix(in oklch, ${paper} 88%, ${ink})`,
    `--muted-foreground:color-mix(in oklch, ${ink} 72%, ${paper})`,
    `--border:color-mix(in oklch, ${ink} 16%, ${paper})`,
    `--input:color-mix(in oklch, ${ink} 24%, ${paper})`,
    `--primary:${primary}`,
    `--ring:${primary}`,
    // Blanco si el color es oscuro, tinta si es claro.
    `--primary-foreground:oklch(from ${primary} clamp(0.18, (0.62 - l) * 1000, 1) 0 0)`,
    `--primary-ink:oklch(from ${primary} min(l, 0.5) c h)`,
    `--accent:color-mix(in oklch, ${primary} 9%, ${paper})`,
    `--secondary:${secondary}`,
    `--secondary-foreground:oklch(from ${secondary} clamp(0.18, (0.62 - l) * 1000, 1) 0 0)`,
    `--secondary-ink:oklch(from ${secondary} min(l, 0.45) c h)`,
  ];
  return <style>{`[data-carta]{${vars.join(";")}}`}</style>;
}
