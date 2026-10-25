import { existsSync } from "node:fs";
import {
  createPrismaClient,
  hashPassword,
  type OrderSource,
  type OrderStatus,
  type OrderType,
} from "../src/index.js";

if (existsSync("../../.env")) process.loadEnvFile("../../.env");

// Datos de prueba: Kaidō Café (sede Caballito), con la carta de kaidocoffee.com y algunos pedidos.
// Es idempotente: borra el local demo (y todo lo que cuelga de él) y lo vuelve a crear.
//
// PRECIOS: la web solo publica el café en grano, la porción de torta y el merch. El precio de los
// cafés sale del Club Kaidō (4 cafés = $22.000). El resto está ESTIMADO (marcado con `// est.`)
// y hay que reemplazarlo por la lista real del local.

// Ids fijos: el panel queda en una URL estable (/panel/local-demo) y los tests saben dónde entrar.
const ID = "local-demo";
const SLUG = "kaido";
const ACCOUNT_ID = "account-kaido";

// Administrador del local. En una base publicada, pasar SEED_ADMIN_PASSWORD con una contraseña fuerte.
const ADMIN_EMAIL = "kaido@holaplaton.com";
const DEV_PASSWORD = "kaido-demo-2026";
const adminPassword = process.env.SEED_ADMIN_PASSWORD || DEV_PASSWORD;

const prisma = createPrismaClient();
try {
  await prisma.local.deleteMany({ where: { OR: [{ id: ID }, { slug: SLUG }] } });

  const account = await prisma.account.upsert({
    where: { id: ACCOUNT_ID },
    update: { name: "Kaidō" },
    create: { id: ACCOUNT_ID, name: "Kaidō" },
  });

  const local = await prisma.local.create({
    data: {
      id: ID,
      accountId: account.id,
      slug: SLUG,
      name: "Kaidō Café",
      // Placeholder: la web no publica el número. Reemplazar por el WhatsApp real del local.
      whatsappPhone: "5491100000000",
      modules: ["DELIVERY", "TAKEAWAY", "DINE_IN"],
      orderTypes: ["DELIVERY", "TAKEAWAY"],
      branding: {
        primaryColor: "#7B1E2B", // bordó
        secondaryColor: "#1C5C4A", // verde
        backgroundColor: "#F4EBDD", // crema
        tagline: "tu pausa en medio del caos",
        website: "https://kaidocoffee.com",
        instagram: "@cafekaido",
        logoUrl: "/locals/kaido/logo.png", // servido por la web (apps/web/public)
      },
      agentSettings: {
        name: "Kaidō",
        tone: "cálido, cercano, con voseo y breve",
        address: "Dr. Nicolás Repetto 1299, Caballito (a pasos de Parque Centenario)",
        deliveryInfo:
          "Envíos en CABA (gratis desde $60.000) y retiro en el local. Tortas enteras por encargo con 24 h.",
        closedMessage:
          "¡Hola! Ahora estamos cerrados. Abrimos de lunes a sábado de 7:30 a 20 y los domingos de 8 a 20:30.",
      },
      openingHours: {
        create: [
          ...[1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
            dayOfWeek,
            opensAt: "07:30",
            closesAt: "20:00",
          })),
          { dayOfWeek: 0, opensAt: "08:00", closesAt: "20:30" },
        ],
      },
    },
  });
  const localId = local.id;

  // ── Grupos de opciones (reutilizables) ──
  const group = (
    name: string,
    minSelect: number,
    maxSelect: number,
    options: [name: string, priceDelta: number][],
  ) =>
    prisma.optionGroup.create({
      data: {
        localId,
        name,
        minSelect,
        maxSelect,
        options: {
          create: options.map(([name, priceDelta], position) => ({ name, priceDelta, position })),
        },
      },
    });

  const coffeeSize = await group("Tamaño", 1, 1, [
    ["Chico", 0],
    ["Grande", 1200], // est.
  ]);
  const milk = await group("Leche", 1, 1, [
    ["Entera", 0],
    ["Descremada", 0],
    ["De avena", 900], // est.
    ["De almendras", 1200], // est.
  ]);
  const coffeeExtras = await group("Extras de café", 0, 2, [
    ["Shot extra de espresso", 1300], // est.
    ["Jarabe de vainilla", 800], // est.
  ]);
  const brunchExtras = await group("Agregados", 0, 3, [
    ["Huevo extra", 1500], // est.
    ["Palta extra", 2500], // est.
    ["Panceta", 2000], // est.
  ]);
  const grind = await group("Molienda", 1, 1, [
    ["En grano", 0],
    ["Molido para filtro", 0],
    ["Molido para espresso", 0],
  ]);

  // ── Carta ──
  type SeedProduct = {
    name: string;
    price: number;
    description?: string;
    available?: boolean;
    stock?: number;
    groups?: string[];
  };
  const menu: { category: string; products: SeedProduct[] }[] = [
    {
      category: "De la barra",
      products: [
        // $5.500 = Club Kaidō (4 cafés por $22.000)
        {
          name: "Filtrado Origami",
          price: 5500,
          description: "Café de especialidad filtrado en Origami.",
          groups: [coffeeSize.id],
        },
        { name: "Capuccino", price: 5500, groups: [coffeeSize.id, milk.id, coffeeExtras.id] },
        { name: "Flat White", price: 5500, groups: [milk.id, coffeeExtras.id] },
        { name: "Latte", price: 5500, groups: [coffeeSize.id, milk.id, coffeeExtras.id] },
      ],
    },
    {
      category: "Para sentarse a comer",
      products: [
        {
          name: "Bun de Pollo Crispy",
          price: 14500,
          description: "Pollo crocante en pan brioche, con papas.",
        }, // est.
        { name: "Bun de Roast Beef", price: 15500 }, // est.
        { name: "Bun de Huevo, Panceta y Cheddar", price: 11000 }, // est.
        {
          name: "Tostado de Brioche J&Q",
          price: 8500,
          description: "Jamón y queso en pan brioche, bien prensado.",
        }, // est.
        { name: "Avocado Toast con Huevo", price: 11500, groups: [brunchExtras.id] }, // est.
        { name: "Avocado Toast", price: 9500, groups: [brunchExtras.id] }, // est.
        { name: "Huevos Revueltos", price: 8000, groups: [brunchExtras.id] }, // est.
        { name: "Huevos en Flor Keto", price: 10500 }, // est.
        { name: "Ñoquis Soufflé de Parmesano", price: 16000 }, // est.
        { name: "Ensalada Caesar con Pollo Crispy", price: 13500 }, // est.
        { name: "Ensalada de Quinoa", price: 11500 }, // est.
        { name: "Mbejú con Hongos", price: 9500 }, // est.
        { name: "Sopa Crema de Boniato", price: 8500 }, // est.
        { name: "Chipa Prensado", price: 7500 }, // est.
        { name: "Yogurt con Granola artesanal", price: 7000 }, // est.
        { name: "Tostadas Clásicas", price: 6000, groups: [brunchExtras.id] }, // est.
      ],
    },
    {
      category: "La vitrina",
      products: [
        // Porción de torta: $15.000 (precio de referencia publicado en Pedidos online)
        {
          name: "Torta Vasca",
          price: 15000,
          description: "Cremosa por dentro, tostada arriba. La estrella de la casa.",
        },
        { name: "Torta Vasca de Chocolate", price: 15000 },
        {
          name: "Matilda de Chocolate",
          price: 15000,
          description: "Torta de chocolate en capas, intensa.",
        },
        { name: "Torta de Frutos Rojos", price: 15000 },
        { name: "Cheesecake", price: 15000 },
        { name: "Tarteleta de Key Lime", price: 8500 }, // est.
        { name: "Tarteleta de Banana Split", price: 8500 }, // est.
        { name: "Tarteleta de Maracuyá y Frutas", price: 8500, available: false }, // est.
        { name: "Roll de Canela", price: 5500, stock: 4 }, // est.
        { name: "Brownie sin TACC", price: 5500 }, // est.
        { name: "Cookies de Chocolate", price: 4000 }, // est.
        { name: "Alfajor de DDL y Frambuesa", price: 4500 }, // est.
        { name: "Budín", price: 4500 }, // est.
        { name: "Tita", price: 3500 }, // est.
        { name: "Medialuna con Dulce de Leche", price: 3200 }, // est.
        { name: "Medialuna de Manteca", price: 2500 }, // est.
        { name: "Chipa", price: 3000 }, // est.
      ],
    },
    {
      category: "Café en grano",
      products: [
        {
          name: "Brasil Mineiro ¼ kg",
          price: 28000,
          description: "250 g de café de especialidad.",
          groups: [grind.id],
        },
        {
          name: "Colombia Antioquia ¼ kg",
          price: 26000,
          description: "250 g de café de especialidad.",
          groups: [grind.id],
        },
        {
          name: "Brasil Peaberry ¼ kg",
          price: 24000,
          description: "250 g de café de especialidad.",
          groups: [grind.id],
        },
        {
          name: "Perú ¼ kg",
          price: 23000,
          description: "250 g de café de especialidad.",
          groups: [grind.id],
        },
      ],
    },
    {
      category: "Merch Kaidō",
      products: [
        { name: "Taza de cerámica", price: 18000 },
        { name: "Gorra Kaidō", price: 26000 },
        { name: "Vaso retornable", price: 7000 },
      ],
    },
  ];

  const products = new Map<string, { id: string; price: number }>();
  for (const [categoryPosition, section] of menu.entries()) {
    const category = await prisma.category.create({
      data: { localId, name: section.category, position: categoryPosition },
    });
    for (const [position, { groups = [], ...product }] of section.products.entries()) {
      const created = await prisma.product.create({
        data: {
          ...product,
          localId,
          categoryId: category.id,
          position,
          optionGroups: { create: groups.map((groupId, i) => ({ groupId, position: i })) },
        },
      });
      products.set(product.name, { id: created.id, price: product.price });
    }
  }

  // ── Administrador ──
  // Se recrea la contraseña en cada seed; las sesiones abiertas se cierran.
  const passwordHash = await hashPassword(adminPassword);
  const admin = await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: { passwordHash, name: "Administración Kaidō", failedLogins: 0, lockedUntil: null },
    create: { email: ADMIN_EMAIL, name: "Administración Kaidō", passwordHash },
  });
  await prisma.session.deleteMany({ where: { userId: admin.id } });
  await prisma.membership.create({ data: { userId: admin.id, localId, role: "OWNER" } });

  // ── Clientes ──
  const customer = (phone: string, name: string, address?: string) =>
    prisma.customer.create({ data: { localId, phone, name, address } });
  const ana = await customer("5491122223333", "Ana", "Av. Díaz Vélez 4800, Caballito");
  const juan = await customer("5491144445555", "Juan");
  const lucia = await customer("5491155556666", "Lucía", "Acoyte 120, 3B, Caballito");
  const martin = await customer("5491166667777", "Martín");
  const sofia = await customer("5491177778888", "Sofía", "Rojas 455, Caballito");

  // ── Pedidos: uno en cada momento del tablero, con horarios relativos a ahora ──
  type SeedItem = {
    product: string;
    quantity: number;
    options?: { group: string; option: string; priceDelta: number }[];
    notes?: string;
  };
  type SeedOrder = {
    customer: { id: string; name: string | null; address: string | null };
    type: OrderType;
    source: OrderSource;
    /** Estados por los que pasó, en orden; el último es el actual. */
    path: OrderStatus[];
    minutesAgo: number;
    notes?: string;
    items: SeedItem[];
  };

  const latteGrandeAvena = {
    product: "Latte",
    quantity: 2,
    options: [
      { group: "Tamaño", option: "Grande", priceDelta: 1200 },
      { group: "Leche", option: "De avena", priceDelta: 900 },
    ],
  };

  // Del más viejo al más nuevo: así los números (#1, #2…) siguen el orden de llegada.
  const orders: SeedOrder[] = [
    {
      customer: ana,
      type: "DELIVERY",
      source: "WHATSAPP",
      path: ["RECEIVED", "ACCEPTED", "PREPARING", "READY", "ON_THE_WAY", "DELIVERED"],
      minutesAgo: 80,
      items: [
        {
          product: "Colombia Antioquia ¼ kg",
          quantity: 1,
          options: [{ group: "Molienda", option: "Molido para filtro", priceDelta: 0 }],
        },
        { product: "Medialuna de Manteca", quantity: 2 },
      ],
    },
    {
      customer: sofia,
      type: "DELIVERY",
      source: "WHATSAPP",
      path: ["RECEIVED", "ACCEPTED", "PREPARING", "READY", "ON_THE_WAY"],
      minutesAgo: 35,
      items: [
        { product: "Matilda de Chocolate", quantity: 1 },
        { ...latteGrandeAvena, quantity: 1 },
      ],
    },
    {
      customer: martin,
      type: "TAKEAWAY",
      source: "STAFF",
      path: ["RECEIVED", "ACCEPTED", "PREPARING", "READY"],
      minutesAgo: 22,
      items: [
        { product: "Medialuna de Manteca", quantity: 6 },
        {
          product: "Filtrado Origami",
          quantity: 2,
          options: [{ group: "Tamaño", option: "Chico", priceDelta: 0 }],
        },
      ],
    },
    {
      customer: lucia,
      type: "DELIVERY",
      source: "WHATSAPP",
      path: ["RECEIVED", "ACCEPTED", "PREPARING"],
      minutesAgo: 14,
      notes: "Tocar timbre 3B",
      items: [
        {
          product: "Avocado Toast con Huevo",
          quantity: 1,
          options: [{ group: "Agregados", option: "Panceta", priceDelta: 2000 }],
          notes: "Huevo bien cocido",
        },
        {
          product: "Capuccino",
          quantity: 1,
          options: [
            { group: "Tamaño", option: "Grande", priceDelta: 1200 },
            { group: "Leche", option: "Entera", priceDelta: 0 },
          ],
        },
      ],
    },
    {
      customer: juan,
      type: "TAKEAWAY",
      source: "MENU",
      path: ["RECEIVED"],
      minutesAgo: 5,
      items: [
        { product: "Bun de Pollo Crispy", quantity: 1 },
        {
          product: "Flat White",
          quantity: 1,
          options: [{ group: "Leche", option: "Entera", priceDelta: 0 }],
        },
      ],
    },
    {
      customer: ana,
      type: "DELIVERY",
      source: "WHATSAPP",
      path: ["RECEIVED"],
      minutesAgo: 2,
      items: [latteGrandeAvena, { product: "Torta Vasca", quantity: 1 }],
    },
  ];

  // Quién crea el pedido según el canal; los cambios siguientes los hace el local desde el panel.
  const creator = { WHATSAPP: "AI", MENU: "CUSTOMER", STAFF: "USER" } as const;
  const now = Date.now();

  for (const [i, { customer, items, path, minutesAgo, ...order }] of orders.entries()) {
    // El precio unitario es el base más lo que suman las opciones; el total sale de los ítems.
    const lines = items.map(({ product, quantity, options = [], notes }) => {
      const { id, price } = products.get(product)!;
      const unitPrice = price + options.reduce((sum, o) => sum + o.priceDelta, 0);
      return { productId: id, productName: product, unitPrice, quantity, options, notes };
    });
    const total = lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);

    // Los cambios de estado se reparten entre que entró el pedido y hace un minuto.
    const createdAt = new Date(now - minutesAgo * 60_000);
    const step = path.length > 1 ? ((minutesAgo - 1) * 60_000) / (path.length - 1) : 0;
    const times = path.map((_, k) => new Date(createdAt.getTime() + k * step));
    const status = path.at(-1)!;

    await prisma.order.create({
      data: {
        ...order,
        localId,
        number: i + 1,
        customerId: customer.id,
        customerName: customer.name,
        deliveryAddress: order.type === "DELIVERY" ? customer.address : null,
        status,
        total,
        createdAt,
        updatedAt: times.at(-1),
        items: { create: lines },
        events: {
          create: path.map((toStatus, k) => ({
            fromStatus: k === 0 ? null : path[k - 1],
            toStatus,
            actor: k === 0 ? creator[order.source] : "USER",
            actorUserId: k === 0 && order.source !== "STAFF" ? null : admin.id,
            createdAt: times[k],
          })),
        },
      },
    });
  }

  // ── Salón: dos sectores y algunas mesas ocupadas, cada una en un momento distinto ──
  const salon = await prisma.tableArea.create({
    data: { localId, name: "Salón", columns: 4, position: 0 },
  });
  const vereda = await prisma.tableArea.create({
    data: { localId, name: "Vereda", columns: 4, position: 1 },
  });
  // [nombre, sector, x, y, lugares]
  const layout: [string, string, number, number, number][] = [
    ["1", salon.id, 0, 0, 2],
    ["2", salon.id, 1, 0, 2],
    ["3", salon.id, 3, 0, 4],
    ["4", salon.id, 0, 1, 4],
    ["5", salon.id, 1, 1, 4],
    ["6", salon.id, 3, 1, 6],
    ["7", salon.id, 0, 2, 2],
    ["8", salon.id, 1, 2, 2],
    ["9", vereda.id, 0, 0, 2],
    ["10", vereda.id, 1, 0, 2],
    ["11", vereda.id, 2, 0, 2],
    ["12", vereda.id, 3, 0, 2],
  ];
  const tables = new Map<string, string>();
  for (const [name, areaId, x, y, seats] of layout) {
    const table = await prisma.table.create({ data: { localId, areaId, name, x, y, seats } });
    tables.set(name, table.id);
  }

  type SeedTable = {
    table: string;
    status: "SEATED" | "ATTENDED" | "ORDERED" | "SERVED" | "BILL_REQUESTED";
    guests: number;
    /** Hace cuánto llegaron y hace cuánto están en el estado actual. */
    openedMinutesAgo: number;
    statusMinutesAgo: number;
    orders?: { path: OrderStatus[]; minutesAgo: number; items: SeedItem[] }[];
  };
  const occupied: SeedTable[] = [
    // Sin atender hace 7 minutos: el panel la marca como urgente.
    { table: "2", status: "SEATED", guests: 2, openedMinutesAgo: 7, statusMinutesAgo: 7 },
    { table: "4", status: "ATTENDED", guests: 3, openedMinutesAgo: 6, statusMinutesAgo: 3 },
    {
      table: "6",
      status: "ORDERED",
      guests: 5,
      openedMinutesAgo: 25,
      statusMinutesAgo: 12,
      orders: [
        {
          path: ["RECEIVED", "ACCEPTED", "PREPARING"],
          minutesAgo: 12,
          items: [
            { product: "Bun de Roast Beef", quantity: 2 },
            { product: "Ñoquis Soufflé de Parmesano", quantity: 1 },
            { product: "Ensalada Caesar con Pollo Crispy", quantity: 2 },
          ],
        },
      ],
    },
    {
      table: "9",
      status: "SERVED",
      guests: 2,
      openedMinutesAgo: 40,
      statusMinutesAgo: 15,
      orders: [
        {
          path: ["RECEIVED", "ACCEPTED", "PREPARING", "READY", "DELIVERED"],
          minutesAgo: 32,
          items: [
            { ...latteGrandeAvena, quantity: 2 },
            { product: "Torta Vasca", quantity: 1 },
          ],
        },
      ],
    },
    {
      table: "3",
      status: "BILL_REQUESTED",
      guests: 4,
      openedMinutesAgo: 70,
      statusMinutesAgo: 2,
      orders: [
        {
          path: ["RECEIVED", "ACCEPTED", "PREPARING", "READY", "DELIVERED"],
          minutesAgo: 62,
          items: [
            { product: "Avocado Toast con Huevo", quantity: 2 },
            {
              product: "Capuccino",
              quantity: 2,
              options: [
                { group: "Tamaño", option: "Chico", priceDelta: 0 },
                { group: "Leche", option: "Entera", priceDelta: 0 },
              ],
            },
          ],
        },
        {
          path: ["RECEIVED", "ACCEPTED", "PREPARING", "READY", "DELIVERED"],
          minutesAgo: 30,
          items: [{ product: "Cheesecake", quantity: 2 }],
        },
      ],
    },
  ];

  let tableOrders = 0;
  for (const seat of occupied) {
    const session = await prisma.tableSession.create({
      data: {
        localId,
        tableId: tables.get(seat.table)!,
        openTableId: tables.get(seat.table)!,
        status: seat.status,
        guests: seat.guests,
        openedAt: new Date(now - seat.openedMinutesAgo * 60_000),
        statusChangedAt: new Date(now - seat.statusMinutesAgo * 60_000),
      },
    });
    for (const { path, minutesAgo, items } of seat.orders ?? []) {
      const lines = items.map(({ product, quantity, options = [], notes }) => {
        const { id, price } = products.get(product)!;
        const unitPrice = price + options.reduce((sum, o) => sum + o.priceDelta, 0);
        return { productId: id, productName: product, unitPrice, quantity, options, notes };
      });
      const createdAt = new Date(now - minutesAgo * 60_000);
      const step = ((minutesAgo - 1) * 60_000) / Math.max(1, path.length - 1);
      const times = path.map((_, k) => new Date(createdAt.getTime() + k * step));
      await prisma.order.create({
        data: {
          localId,
          number: orders.length + ++tableOrders,
          type: "DINE_IN",
          source: "STAFF",
          status: path.at(-1)!,
          total: lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0),
          tableSessionId: session.id,
          createdAt,
          updatedAt: times.at(-1),
          items: { create: lines },
          events: {
            create: path.map((toStatus, k) => ({
              fromStatus: k === 0 ? null : path[k - 1],
              toStatus,
              actor: "USER" as const,
              actorUserId: admin.id,
              createdAt: times[k],
            })),
          },
        },
      });
    }
  }

  console.log(
    `Seed OK: local "${local.name}" (/carta/${SLUG}) con ${products.size} productos, ${orders.length + tableOrders} pedidos y ${layout.length} mesas.`,
  );
  console.log(
    `Usuario: ${ADMIN_EMAIL} · contraseña: ${
      adminPassword === DEV_PASSWORD ? DEV_PASSWORD : "la de SEED_ADMIN_PASSWORD"
    }`,
  );
} finally {
  await prisma.$disconnect();
}
