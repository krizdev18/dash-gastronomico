import { existsSync } from "node:fs";

// Acceso directo a la base para preparar datos de prueba. Los tests corren en paralelo en tres
// navegadores: cada uno crea sus propios pedidos para no pisarse con los demás.
if (existsSync("../../.env")) process.loadEnvFile("../../.env");

const LOCAL_ID = "local-demo";

/** Crea un pedido nuevo (recién entrado por WhatsApp) para un cliente con nombre único. */
export async function createTestOrder(
  customerName: string,
  type: "DELIVERY" | "TAKEAWAY" = "DELIVERY",
) {
  // Import dinámico: el cliente generado de Prisma es ESM puro y el compilador de Playwright no
  // puede pasarlo a CommonJS con un import estático.
  const { createPrismaClient } = await import("@dash/db");
  const db = createPrismaClient();
  try {
    const unique = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const customer = await db.customer.create({
      data: {
        localId: LOCAL_ID,
        phone: `549${unique}`,
        name: customerName,
        address: "Av. Siempreviva 742",
      },
    });
    // Número alto y aleatorio: no choca con los del seed ni con los de otros tests.
    const number = 100_000 + Math.floor(Math.random() * 900_000);
    return await db.order.create({
      data: {
        localId: LOCAL_ID,
        number,
        customerId: customer.id,
        type,
        source: "WHATSAPP",
        status: "RECEIVED",
        deliveryAddress: type === "DELIVERY" ? customer.address : null,
        total: 5500,
        items: { create: [{ productName: "Latte", unitPrice: 5500, quantity: 1, options: [] }] },
        events: { create: { toStatus: "RECEIVED", actor: "AI" } },
      },
    });
  } finally {
    await db.$disconnect();
  }
}
