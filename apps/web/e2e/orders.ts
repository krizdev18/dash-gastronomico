// Pedidos de prueba: se hacen por la carta pública, como un cliente real. Así toman el número
// correlativo del local y pasan por las mismas validaciones. Los tests corren en paralelo en tres
// navegadores: cada uno crea sus propios pedidos para no pisarse con los demás.

const API = `http://localhost:${process.env.API_PORT ?? "3001"}`;
const SLUG = "kaido";
// Un producto sin opciones ni stock controlado en el seed.
const PRODUCT = "Medialuna de Manteca";

let productId: Promise<string> | undefined;

function findProduct() {
  return (productId ??= fetch(`${API}/menu/${SLUG}`)
    .then((res) => res.json())
    .then((menu: { categories: { products: { id: string; name: string }[] }[] }) => {
      const product = menu.categories
        .flatMap((category) => category.products)
        .find((candidate) => candidate.name === PRODUCT);
      if (!product) throw new Error(`No está "${PRODUCT}" en la carta de ${SLUG}`);
      return product.id;
    }));
}

/** Pide algo desde la carta online a nombre de un cliente; devuelve número y código de seguimiento. */
export async function createTestOrder(
  customerName: string,
  type: "DELIVERY" | "TAKEAWAY" = "DELIVERY",
) {
  const res = await fetch(`${API}/menu/${SLUG}/orders`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      type,
      customer: {
        name: customerName,
        phone: `54911${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`,
      },
      address: type === "DELIVERY" ? "Av. Siempreviva 742" : undefined,
      items: [{ productId: await findProduct(), quantity: 1 }],
    }),
  });
  if (!res.ok) throw new Error(`No se pudo crear el pedido de prueba: ${await res.text()}`);
  return (await res.json()) as { number: number; trackingCode: string };
}
