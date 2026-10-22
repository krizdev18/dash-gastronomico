import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8">
      <h1 className="text-3xl font-semibold tracking-tight">Dash Gastronómico</h1>
      <p className="text-muted-foreground">Panel de gestión para locales gastronómicos.</p>
      <Button>Empezar</Button>
    </main>
  );
}
