import Link from "next/link";

export async function BackToCarta({ params }: { params: Promise<{ localId: string }> }) {
  const { localId } = await params;
  return (
    <Link
      href={`/panel/${localId}/carta`}
      className="text-sm text-muted-foreground hover:text-foreground"
    >
      ← Volver a la carta
    </Link>
  );
}
