import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center gap-6 px-4 py-16">
      <Logo />
      <p className="text-sm font-medium tracking-[0.08em] text-muted-foreground uppercase">
        Error 404
      </p>
      <h1 className="font-display text-5xl leading-[0.95]">
        Esto no está <span className="text-primary-ink">en la carta.</span>
      </h1>
      <p className="text-lg text-muted-foreground">
        La página que buscás no existe o se borró. Puede que el producto o el local ya no estén.
      </p>
      <Link href="/" className={buttonVariants({ size: "lg" })}>
        Volver al inicio
      </Link>
    </main>
  );
}
