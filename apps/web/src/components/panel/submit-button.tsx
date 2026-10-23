"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

/** Botón de envío que se deshabilita mientras la acción corre. Con `confirm`, pide confirmación antes. */
export function SubmitButton({
  confirm,
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, "type"> & { confirm?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button
      {...props}
      type="submit"
      disabled={pending || props.disabled}
      onClick={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
      }}
    >
      {children}
    </Button>
  );
}
