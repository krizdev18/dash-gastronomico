import { API_URL } from "@/lib/api";

/**
 * El logo que el local subió en Ajustes. Vive en la API; la web lo sirve desde su propio dominio
 * para que la carta y el panel lo usen como cualquier imagen. La URL lleva ?v=<fecha del logo>,
 * así que se puede guardar en caché por mucho tiempo.
 */
export async function GET(_request: Request, { params }: RouteContext<"/media/[slug]/logo">) {
  const { slug } = await params;
  const res = await fetch(`${API_URL}/menu/${encodeURIComponent(slug)}/logo`);
  if (!res.ok) return new Response(null, { status: 404 });
  return new Response(res.body, {
    headers: {
      "content-type": res.headers.get("content-type") ?? "image/png",
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}
