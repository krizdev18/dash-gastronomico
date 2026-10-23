"use client";

import { Button } from "@/components/ui/button";

export default function PanelError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="text-lg font-semibold">No se pudo cargar el panel</h1>
      <p className="text-sm text-muted-foreground">
        Puede que la API no esté corriendo. Revisá que <code>pnpm dev</code> esté levantado y probá
        de nuevo.
      </p>
      {process.env.NODE_ENV === "development" && error instanceof Error && (
        <p className="text-xs text-muted-foreground">{error.message}</p>
      )}
      <Button onClick={() => retry()}>Reintentar</Button>
    </div>
  );
}
