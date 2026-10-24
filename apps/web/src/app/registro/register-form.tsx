"use client";

import { useActionState, useId } from "react";
import { SubmitButton } from "@/components/panel/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { register } from "./actions";

export function RegisterForm() {
  const [state, formAction] = useActionState(register, null);
  const uid = useId();
  const error = (field: string) => state?.fieldErrors?.[field];

  return (
    <form action={formAction} className="grid gap-5 rounded-3xl border bg-card p-6 sm:p-8">
      <div className="grid gap-1.5">
        <Label htmlFor={`${uid}-name`}>Tu nombre</Label>
        <Input
          id={`${uid}-name`}
          name="name"
          autoComplete="name"
          required
          defaultValue={state?.values.name}
          aria-invalid={!!error("name") || undefined}
          className="h-10"
        />
        {error("name") && <p className="text-sm text-destructive">{error("name")}</p>}
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${uid}-email`}>Email</Label>
        <Input
          id={`${uid}-email`}
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state?.values.email}
          aria-invalid={!!error("email") || undefined}
          className="h-10"
        />
        {error("email") && <p className="text-sm text-destructive">{error("email")}</p>}
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${uid}-password`}>Contraseña</Label>
        <Input
          id={`${uid}-password`}
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          aria-invalid={!!error("password") || undefined}
          className="h-10"
        />
        <p
          className={
            error("password") ? "text-sm text-destructive" : "text-xs text-muted-foreground"
          }
        >
          {error("password") ?? "Al menos 8 caracteres."}
        </p>
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <SubmitButton size="lg" className="h-10 font-semibold">
        Crear mi cuenta
      </SubmitButton>
    </form>
  );
}
