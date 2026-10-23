"use client";

import { useActionState, useId } from "react";
import { SubmitButton } from "@/components/panel/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login } from "./actions";

export function LoginForm() {
  const [state, formAction] = useActionState(login, null);
  const uid = useId();

  return (
    <form action={formAction} className="grid gap-5 rounded-3xl border bg-card p-6 sm:p-8">
      <div className="grid gap-1.5">
        <Label htmlFor={`${uid}-email`}>Email</Label>
        <Input
          id={`${uid}-email`}
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state?.email}
          className="h-10"
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${uid}-password`}>Contraseña</Label>
        <Input
          id={`${uid}-password`}
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-10"
        />
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <SubmitButton size="lg" className="h-10 font-semibold">
        Ingresar
      </SubmitButton>
    </form>
  );
}
