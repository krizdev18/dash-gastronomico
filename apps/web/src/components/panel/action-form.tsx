"use client";

import { type ReactNode, useActionState } from "react";
import type { FormState } from "@/app/panel/actions";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

/** Formulario chico que llama a una Server Action y muestra el error que devuelva. */
export function ActionForm({
  action,
  children,
  className,
  "aria-label": ariaLabel,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  "aria-label"?: string;
}) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction} className={className} aria-label={ariaLabel}>
      {children}
      <FormError state={state} />
    </form>
  );
}

/** Con `fieldDetails`, suma el detalle de cada campo (para formularios que no los muestran junto al campo). */
export function FormError({
  state,
  fieldDetails = true,
}: {
  state: FormState;
  fieldDetails?: boolean;
}) {
  if (!state?.error) return null;
  const details = fieldDetails ? Object.values(state.fieldErrors ?? {}) : [];
  return (
    <p role="alert" className="basis-full text-sm text-destructive">
      {state.error}
      {details.length > 0 && ` ${details.join(". ")}.`}
    </p>
  );
}
