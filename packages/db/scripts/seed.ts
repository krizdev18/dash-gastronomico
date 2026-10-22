import { existsSync } from "node:fs";
import {
  createPrismaClient,
  type OrderSource,
  type OrderStatus,
  type OrderType,
} from "../src/index.js";

if (existsSync("../../.env")) process.loadEnvFile("../../.env");

// Datos de prueba: un local de ejemplo con su carta y algunos pedidos.
// Es idempotente: borra el local demo (y todo lo que cuelga de él) y lo vuelve a crear.
const SLUG = "pizzeria-demo";

const prisma = createPrismaClient();
try {
  await prisma.local.deleteMany({ where: { slug: SLUG } });

  const local = await prisma.local.create({
    data: {
      slug: SLUG,
      name: "La Esquina (demo)",
      whatsappPhone: "5491100000000",
      modules: ["DELIVERY", "TAKEAWAY"],
      orderTypes: ["DELIVERY", "TAKEAWAY"],
      branding: { primaryColor: "#c2410c", logoUrl: null },
      agentSettings: {
        name: "Sofi",
        tone: "cercano, con voseo, breve",
        closedMessage:
          "¡Hola! Ahora estamos cerrados. Abrimos de martes a domingo desde las 19:30.",
      },
      openingHours: {
        // Martes a domingo a la noche, y mediodía los fines de semana.
        create: [
          ...[2, 3, 4, 5, 6, 0].map((dayOfWeek) => ({
            dayOfWeek,
            opensAt: "19:30",
            closesAt: "23:59",
          })),
          ...[6, 0].map((dayOfWeek) => ({ dayOfWeek, opensAt: "12:00", closesAt: "15:00" })),
        ],
      },
    },
  });
  const localId = local.id;

  // ── Grupos de opciones (reutilizables) ──
  const pizzaSize = await prisma.optionGroup.create({
    data: {
      localId,
      name: "Tamaño",
      minSelect: 1,
      maxSelect: 1,
      options: {
        create: [
          { name: "Chica (4 porciones)", priceDelta: 0, position: 0 },
          { name: "Grande (8 porciones)", priceDelta: 4500, position: 1 },
        ],
      },
    },
  });
  const pizzaExtras = await prisma.optionGroup.create({
    data: {
      localId,
      name: "Extras",
      minSelect: 0,
      maxSelect: 3,
      options: {
        create: [
          { name: "Extra muzzarella", priceDelta: 1800, position: 0 },
          { name: "Aceitunas", priceDelta: 600, position: 1 },
          { name: "Huevo", priceDelta: 900, position: 2 },
          { name: "Jamón", priceDelta: 1500, position: 3 },
        ],
      },
    },
  });
  const empanadaCooking = await prisma.optionGroup.create({
    data: {
      localId,
      name: "Cocción",
      minSelect: 1,
      maxSelect: 1,
      options: {
        create: [
          { name: "Al horno", priceDelta: 0, position: 0 },
          { name: "Fritas", priceDelta: 0, position: 1 },
        ],
      },
    },
  });
  const drinkSize = await prisma.optionGroup.create({
    data: {
      localId,
      name: "Tamaño",
      minSelect: 1,
      maxSelect: 1,
      options: {
        create: [
          { name: "500 ml", priceDelta: 0, position: 0 },
          { name: "1,5 L", priceDelta: 2200, position: 1 },
        ],
      },
    },
  });

  // ── Carta ──
  const menu = [
    {
      category: "Pizzas",
      groups: [pizzaSize.id, pizzaExtras.id],
      products: [
        { name: "Muzzarella", description: "Salsa de tomate, muzzarella y orégano.", price: 9500 },
        {
          name: "Napolitana",
          description: "Muzzarella, rodajas de tomate, ajo y perejil.",
          price: 11000,
        },
        { name: "Fugazzeta", description: "Rellena de muzzarella, con cebolla.", price: 12000 },
        {
          name: "Calabresa",
          description: "Muzzarella y longaniza calabresa.",
          price: 12500,
          available: false,
        },
      ],
    },
    {
      category: "Empanadas",
      groups: [empanadaCooking.id],
      products: [
        { name: "Carne cortada a cuchillo", price: 1600 },
        { name: "Jamón y queso", price: 1500 },
        { name: "Humita", price: 1500 },
      ],
    },
    {
      category: "Bebidas",
      groups: [drinkSize.id],
      products: [
        { name: "Gaseosa línea Coca-Cola", price: 2000 },
        { name: "Agua sin gas", price: 1500 },
      ],
    },
    {
      category: "Postres",
      groups: [],
      products: [{ name: "Flan casero con dulce de leche", price: 3500, stock: 6 }],
    },
  ];

  const products = new Map<string, { id: string; price: number }>();
  for (const [categoryPosition, section] of menu.entries()) {
    const category = await prisma.category.create({
      data: { localId, name: section.category, position: categoryPosition },
    });
    for (const [position, product] of section.products.entries()) {
      const created = await prisma.product.create({
        data: {
          ...product,
          localId,
          categoryId: category.id,
          position,
          optionGroups: { create: section.groups.map((groupId, i) => ({ groupId, position: i })) },
        },
      });
      products.set(product.name, { id: created.id, price: product.price });
    }
  }

  // ── Clientes y pedidos ──
  const ana = await prisma.customer.create({
    data: {
      localId,
      phone: "5491122223333",
      name: "Ana",
      address: "Av. Rivadavia 5000, Caballito",
    },
  });
  const juan = await prisma.customer.create({
    data: { localId, phone: "5491144445555", name: "Juan" },
  });

  type SeedItem = {
    product: string;
    quantity: number;
    options?: { group: string; option: string; priceDelta: number }[];
  };
  type SeedOrder = {
    customerId: string;
    type: OrderType;
    status: OrderStatus;
    source: OrderSource;
    deliveryAddress?: string;
    items: SeedItem[];
  };

  const orders: SeedOrder[] = [
    {
      customerId: ana.id,
      type: "DELIVERY",
      status: "PREPARING",
      source: "WHATSAPP",
      deliveryAddress: ana.address ?? undefined,
      items: [
        {
          product: "Muzzarella",
          quantity: 1,
          options: [
            { group: "Tamaño", option: "Grande (8 porciones)", priceDelta: 4500 },
            { group: "Extras", option: "Extra muzzarella", priceDelta: 1800 },
          ],
        },
        {
          product: "Gaseosa línea Coca-Cola",
          quantity: 1,
          options: [{ group: "Tamaño", option: "1,5 L", priceDelta: 2200 }],
        },
      ],
    },
    {
      customerId: juan.id,
      type: "TAKEAWAY",
      status: "RECEIVED",
      source: "MENU",
      items: [
        {
          product: "Carne cortada a cuchillo",
          quantity: 6,
          options: [{ group: "Cocción", option: "Al horno", priceDelta: 0 }],
        },
        {
          product: "Humita",
          quantity: 6,
          options: [{ group: "Cocción", option: "Al horno", priceDelta: 0 }],
        },
      ],
    },
    {
      customerId: ana.id,
      type: "DELIVERY",
      status: "DELIVERED",
      source: "WHATSAPP",
      deliveryAddress: ana.address ?? undefined,
      items: [
        {
          product: "Napolitana",
          quantity: 1,
          options: [{ group: "Tamaño", option: "Chica (4 porciones)", priceDelta: 0 }],
        },
        { product: "Flan casero con dulce de leche", quantity: 2 },
      ],
    },
  ];

  for (const [i, { items, ...order }] of orders.entries()) {
    // El precio unitario es el base más lo que suman las opciones; el total sale de los ítems.
    const lines = items.map(({ product, quantity, options = [] }) => {
      const { id, price } = products.get(product)!;
      const unitPrice = price + options.reduce((sum, o) => sum + o.priceDelta, 0);
      return { productId: id, productName: product, unitPrice, quantity, options };
    });
    const total = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
    await prisma.order.create({
      data: { ...order, localId, number: i + 1, total, items: { create: lines } },
    });
  }

  console.log(
    `Seed OK: local "${local.name}" (/carta/${SLUG}) con ${products.size} productos y ${orders.length} pedidos.`,
  );
} finally {
  await prisma.$disconnect();
}
