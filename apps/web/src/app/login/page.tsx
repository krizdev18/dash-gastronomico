import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { LoginForm } from "./login-form";

export const metadata = { title: "Ingresar · A Punto" };

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="grid w-full max-w-sm gap-8">
        <Link href="/" aria-label="Inicio de A Punto" className="justify-self-start">
          <Logo />
        </Link>
        <div className="grid gap-2">
          <h1 className="font-display text-4xl leading-[0.95]">
            Entrá a <span className="text-primary-ink">tu local.</span>
          </h1>
          <p className="text-muted-foreground">
            Con el email y la contraseña de tu cuenta de A Punto.
          </p>
        </div>
        <LoginForm />
        <p className="text-center text-sm text-muted-foreground">
          ¿Todavía no usás A Punto?{" "}
          <Link
            href="/registro"
            className="font-semibold text-foreground underline-offset-4 hover:underline"
          >
            Registrá tu local
          </Link>
        </p>
      </div>
    </main>
  );
}
