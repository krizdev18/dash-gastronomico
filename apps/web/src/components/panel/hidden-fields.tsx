/** Campos ocultos con los ids que necesita una Server Action (ver la nota en app/panel/actions.ts). */
export function HiddenFields({ values }: { values: Record<string, string | boolean> }) {
  return Object.entries(values).map(([name, value]) => (
    <input key={name} type="hidden" name={name} value={String(value)} />
  ));
}
