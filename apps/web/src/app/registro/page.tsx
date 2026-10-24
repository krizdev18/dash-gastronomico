import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { RegisterForm } from "./register-form";

export const metadata = { title: "Registrá tu local · A Punto" };

/** Registro abierto: el dueño crea su cuenta y, en el paso siguiente, su local. */
export default function RegistroPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="grid w-full max-w-sm gap-8">
        <Link href="/" aria-label="Inicio de A Punto" className="justify-self-start">
          <Logo />
        </Link>
        <div className="grid gap-2">
          <h1 className="font-display text-4xl leading-[0.95]">
            Tu local, <span className="text-primary-ink">a punto.</span>
          </h1>
          <p className="text-muted-foreground">
            Creá tu cuenta y en dos minutos tenés tu carta online, tu comanda y tu agente de
            WhatsApp.
          </p>
        </div>
        <RegisterForm />
        <p className="text-center text-sm text-muted-foreground">
          ¿Ya tenés cuenta?{" "}
          <Link
            href="/login"
            className="font-semibold text-foreground underline-offset-4 hover:underline"
          >
            Ingresá
          </Link>
        </p>
      </div>
    </main>
  );
}
