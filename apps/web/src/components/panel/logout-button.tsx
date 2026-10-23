"use client";

import { LogOut } from "lucide-react";
import { useTransition } from "react";
import { logout } from "@/app/login/actions";
import { Button } from "@/components/ui/button";

/**
 * Cierra la sesión y recarga la página entera: Next guarda ocultas las páginas visitadas (Activity),
 * y con una navegación común el panel de este usuario seguiría en memoria para el que venga después.
 */
export function LogoutButton() {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await logout();
          // Recarga completa a propósito (ver arriba): el router de Next conservaría el panel en memoria.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign("/login");
        })
      }
    >
      <LogOut aria-hidden />
      Salir
    </Button>
  );
}
