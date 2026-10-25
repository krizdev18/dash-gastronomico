import { existsSync } from "node:fs";
import {
  createPrismaClient,
  hashPassword,
  type OrderSource,
  type OrderStatus,
  type OrderType,
} from "../src/index.js";

if (existsSync("../../.env")) process.loadEnvFile("../../.env");

// Demo de venta: Dios Gelato (heladería de autor, CABA), con sus dos sedes bajo una misma cuenta.
// Es idempotente: borra solo las sedes de Dios Gelato y las vuelve a crear. No toca a Kaidō.
//
// FUENTES: precios, tamaños y toppings de su carta en Rappi (Palermo, octubre de 2026); dirección y
// horario también de Rappi. Los sabores de autor salen de la nota de Show de Noticias. Lo que no está
// publicado (sabores clásicos, horario de Caballito, cómo se reparten los gustos en los combos) está
// ESTIMADO y marcado con `// est.`: hay que confirmarlo con el local.

const ACCOUNT_ID = "account-dios-gelato";

// Dueño de la cuenta. En una base publicada, pasar SEED_ADMIN_PASSWORD con una contraseña fuerte.
const ADMIN_EMAIL = "diosgelato@holaplaton.com";
const DEV_PASSWORD = "dios-demo-2026";
const adminPassword = process.env.SEED_ADMIN_PASSWORD || DEV_PASSWORD;

type Sede = {
  id: string;
  slug: string;
  name: string;
  address: string;
  hours: { opensAt: string; closesAt: string };
};

// Ids fijos: el panel queda en URLs estables (/panel/dios-palermo y /panel/dios-caballito).
const PALERMO: Sede = {
  id: "dios-palermo",
  slug: "diosgelato",
  name: "Dios Gelato Palermo",
  address: "Av. Gral. Las Heras 3800, Palermo",
  hours: { opensAt: "12:00", closesAt: "23:00" },
};
const CABALLITO: Sede = {
  id: "dios-caballito",
  slug: "diosgelato-caballito",
  name: "Dios Gelato Caballito",
  address: "Riglos 303, esquina Formosa, Caballito",
  hours: { opensAt: "12:00", closesAt: "23:00" }, // est.
};

// Sabores de autor publicados en la prensa, y algunos clásicos que tiene cualquier heladería.
const FLAVORS: [name: string, available?: boolean][] = [
  ["Chocolate Dios"],
  ["Chocolate Dubai"],
  ["Chocolate Dubai Blanco", false], // agotado, para mostrar cómo se ve
  ["Dulce de Leche Dios"],
  ["Cheesecake de Pistacho"],
  ["Crema de Frambuesas con Nutella"],
  ["Chocolate 90%"],
  ["Torta Tiramisú"],
  ["Mascarpone con Frutos Rojos"],
  ["Lemon Pie"],
  ["Nocciola con Rocher"],
  ["Pistacho"], // est.
  ["Dulce de Leche"], // est.
  ["Sambayón"], // est.
  ["Crema Americana"], // est.
  ["Frutilla a la Crema"], // est.
  ["Frutilla al Agua (vegano)"], // est.
  ["Limón al Agua (vegano)"], // est.
  ["Mango (vegano)"], // est.
];

const prisma = createPrismaClient();
try {
  const sedes = [PALERMO, CABALLITO];
  await prisma.local.deleteMany({
    where: { OR: sedes.flatMap((s) => [{ id: s.id }, { slug: s.slug }]) },
  });

  const account = await prisma.account.upsert({
    where: { id: ACCOUNT_ID },
    update: { name: "Dios Gelato" },
    create: { id: ACCOUNT_ID, name: "Dios Gelato" },
  });

  // ── Dueño: una sola persona con acceso a las dos sedes (elige en /panel) ──
  const passwordHash = await hashPassword(adminPassword);
  const admin = await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: { passwordHash, name: "Dios Gelato", failedLogins: 0, lockedUntil: null },
    create: { email: ADMIN_EMAIL, name: "Dios Gelato", passwordHash },
  });
  await prisma.session.deleteMany({ where: { userId: admin.id } });

  for (const sede of sedes) {
    const local = await prisma.local.create({
      data: {
        id: sede.id,
        accountId: account.id,
        slug: sede.slug,
        name: sede.name,
        // Sin número: no está publicado. Se carga en Ajustes cuando el local lo pase.
        whatsappPhone: null,
        modules: ["DELIVERY", "TAKEAWAY"],
        orderTypes: ["DELIVERY", "TAKEAWAY"],
        branding: {
          // Colores del logo vectorizado (el amarillo de las letras es #F7E21B)
          primaryColor: "#0A50B8", // azul
          secondaryColor: "#D0202E", // rojo
          backgroundColor: "#FBF4DC", // crema de vainilla
          tagline: "Helados de autor. Reinventamos el helado.",
          instagram: "@diosgelato",
          // Versión con fondo azul: el amarillo sobre la crema casi no se lee.
          logoUrl: "/locals/dios-gelato/logo.svg", // servido por la web (apps/web/public)
        },
        agentSettings: {
          name: "Dios Gelato",
          tone: "alegre, cercano, con voseo y breve",
          address: sede.address,
          deliveryInfo:
            "Envíos por la zona y retiro en el local. Los potes salen bien cerrados y con bolsa térmica.", // est.
          closedMessage: `¡Hola! Ahora estamos cerrados. Abrimos todos los días de ${sede.hours.opensAt} a ${sede.hours.closesAt}.`,
        },
        openingHours: {
          create: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({ dayOfWeek, ...sede.hours })),
        },
        memberships: { create: { userId: admin.id, role: "OWNER" } },
      },
    });
    const localId = local.id;

    // ── Grupos de opciones ──
    const group = (
      name: string,
      minSelect: number,
      maxSelect: number,
      options: [name: string, priceDelta: number, available?: boolean][],
    ) =>
      prisma.optionGroup.create({
        data: {
          localId,
          name,
          minSelect,
          maxSelect,
          options: {
            create: options.map(([name, priceDelta, available = true], position) => ({
              name,
              priceDelta,
              available,
              position,
            })),
          },
        },
      });
    // Cada pote elige sus gustos en un grupo propio: así un combo de dos potes pide los dos.
    const flavors = (name: string, max: number) =>
      group(
        name,
        1,
        max,
        FLAVORS.map(([flavor, available]) => [flavor, 0, available]),
      );

    const gustosKilo = await flavors("Gustos del kilo", 4);
    const gustos = await flavors("Gustos", 3);
    const gustosMedio = await flavors("Gustos del ½ kg", 3);
    const gustosKilo1 = await flavors("Gustos del 1er kilo", 4);
    const gustosKilo2 = await flavors("Gustos del 2do kilo", 4);
    const gustosCuartos = [];
    for (const n of [1, 2, 3, 4]) gustosCuartos.push(await flavors(`Gustos del cuarto ${n}`, 3));
    const toppings = await group("Toppings", 0, 2, [
      ["Pistachos caramelizados", 7000],
      ["Almendras", 5000],
    ]);

    // ── Carta (precios de Rappi) ──
    type SeedProduct = { name: string; price: number; description?: string; groups?: string[] };
    const menu: { category: string; products: SeedProduct[] }[] = [
      {
        category: "Helados",
        products: [
          {
            name: "1 kg de helado",
            price: 30000,
            description: "Hasta 4 gustos.",
            groups: [gustosKilo.id, toppings.id],
          },
          {
            name: "½ kg de helado",
            price: 18100,
            description: "Hasta 3 gustos.",
            groups: [gustos.id, toppings.id],
          },
          {
            name: "¼ kg de helado",
            price: 12800,
            description: "Hasta 3 gustos.",
            groups: [gustos.id, toppings.id],
          },
        ],
      },
      {
        category: "Combos",
        products: [
          {
            name: "Combo 1 ½ kg",
            price: 39000,
            description: "Un kilo y un medio kilo, cada uno con sus gustos.",
            // est.: Rappi dice "3 sabores a elegir"; acá cada pote elige los suyos.
            groups: [gustosKilo.id, gustosMedio.id, toppings.id],
          },
          {
            name: "Combo 2 kg",
            price: 50000,
            description: "Dos kilos, cada uno con hasta 4 gustos.", // est.
            groups: [gustosKilo1.id, gustosKilo2.id, toppings.id],
          },
          {
            name: "Combo 4x3 en cuartos",
            price: 36000,
            description: "Llevás 4 cuartos al precio de 3. Hasta 3 gustos en cada uno.",
            groups: [...gustosCuartos.map((g) => g.id), toppings.id],
          },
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

    // ── Pedidos: una noche movida en Palermo y algo más tranquilo en Caballito ──
    type SeedItem = {
      product: string;
      quantity: number;
      options?: { group: string; option: string; priceDelta: number }[];
      notes?: string;
    };
    type SeedOrder = {
      customer: [phone: string, name: string, address?: string];
      type: OrderType;
      source: OrderSource;
      /** Estados por los que pasó, en orden; el último es el actual. */
      path: OrderStatus[];
      minutesAgo: number;
      notes?: string;
      items: SeedItem[];
    };
    const pick = (group: string, ...names: string[]) =>
      names.map((option) => ({ group, option, priceDelta: 0 }));
    const pistachos = { group: "Toppings", option: "Pistachos caramelizados", priceDelta: 7000 };
    const almendras = { group: "Toppings", option: "Almendras", priceDelta: 5000 };

    const delivered: OrderStatus[] = [
      "RECEIVED",
      "ACCEPTED",
      "PREPARING",
      "READY",
      "ON_THE_WAY",
      "DELIVERED",
    ];
    const pickedUp: OrderStatus[] = ["RECEIVED", "ACCEPTED", "PREPARING", "READY", "DELIVERED"];

    // Del más viejo al más nuevo: así los números (#1, #2…) siguen el orden de llegada.
    const orders: SeedOrder[] =
      sede === PALERMO
        ? [
            {
              customer: ["5491123456701", "Camila", "Av. Coronel Díaz 2150, 5A, Palermo"],
              type: "DELIVERY",
              source: "WHATSAPP",
              path: delivered,
              minutesAgo: 95,
              items: [
                {
                  product: "1 kg de helado",
                  quantity: 1,
                  options: [
                    ...pick(
                      "Gustos del kilo",
                      "Chocolate Dios",
                      "Dulce de Leche Dios",
                      "Pistacho",
                      "Lemon Pie",
                    ),
                    pistachos,
                  ],
                },
              ],
            },
            {
              customer: ["5491123456702", "Tomás"],
              type: "TAKEAWAY",
              source: "MENU",
              path: pickedUp,
              minutesAgo: 70,
              items: [
                {
                  product: "¼ kg de helado",
                  quantity: 1,
                  options: pick("Gustos", "Chocolate Dubai", "Cheesecake de Pistacho"),
                },
              ],
            },
            {
              customer: ["5491123456703", "Valentina", "Cabello 3600, 8B, Palermo"],
              type: "DELIVERY",
              source: "WHATSAPP",
              path: delivered.slice(0, 5),
              minutesAgo: 32,
              notes: "Es para un cumple, si pueden mandar cucharitas de más",
              items: [
                {
                  product: "Combo 2 kg",
                  quantity: 1,
                  options: [
                    ...pick(
                      "Gustos del 1er kilo",
                      "Chocolate Dios",
                      "Torta Tiramisú",
                      "Sambayón",
                      "Dulce de Leche",
                    ),
                    ...pick(
                      "Gustos del 2do kilo",
                      "Nocciola con Rocher",
                      "Frutilla a la Crema",
                      "Crema Americana",
                    ),
                  ],
                },
              ],
            },
            {
              customer: ["5491123456704", "Nicolás"],
              type: "TAKEAWAY",
              source: "STAFF",
              path: pickedUp.slice(0, 4),
              minutesAgo: 18,
              items: [
                {
                  product: "½ kg de helado",
                  quantity: 2,
                  options: pick("Gustos", "Chocolate 90%", "Mascarpone con Frutos Rojos"),
                },
              ],
            },
            {
              customer: ["5491123456705", "Julieta", "Av. Gral. Las Heras 3550, 2C, Palermo"],
              type: "DELIVERY",
              source: "MENU",
              path: ["RECEIVED", "ACCEPTED", "PREPARING"],
              minutesAgo: 12,
              items: [
                {
                  product: "Combo 1 ½ kg",
                  quantity: 1,
                  options: [
                    ...pick(
                      "Gustos del kilo",
                      "Dulce de Leche Dios",
                      "Chocolate Dubai",
                      "Crema de Frambuesas con Nutella",
                    ),
                    ...pick("Gustos del ½ kg", "Limón al Agua (vegano)", "Mango (vegano)"),
                  ],
                },
              ],
            },
            {
              customer: ["5491123456706", "Federico", "Salguero 2900, 1A, Palermo"],
              type: "DELIVERY",
              source: "WHATSAPP",
              path: ["RECEIVED", "ACCEPTED", "PREPARING"],
              minutesAgo: 9,
              notes: "Timbre 1A, no anda el portero: llamar al llegar",
              items: [
                {
                  product: "Combo 4x3 en cuartos",
                  quantity: 1,
                  options: [
                    ...pick("Gustos del cuarto 1", "Chocolate Dios", "Dulce de Leche"),
                    ...pick("Gustos del cuarto 2", "Frutilla al Agua (vegano)"),
                    ...pick("Gustos del cuarto 3", "Lemon Pie", "Cheesecake de Pistacho"),
                    ...pick("Gustos del cuarto 4", "Sambayón", "Torta Tiramisú"),
                  ],
                },
              ],
            },
            {
              customer: ["5491123456707", "Agustina"],
              type: "TAKEAWAY",
              source: "WHATSAPP",
              path: ["RECEIVED", "ACCEPTED"],
              minutesAgo: 6,
              items: [
                {
                  product: "1 kg de helado",
                  quantity: 1,
                  options: pick(
                    "Gustos del kilo",
                    "Pistacho",
                    "Nocciola con Rocher",
                    "Chocolate Dubai",
                  ),
                },
              ],
            },
            {
              customer: ["5491123456708", "Martina", "Gurruchaga 2400, Palermo"],
              type: "DELIVERY",
              source: "MENU",
              path: ["RECEIVED"],
              minutesAgo: 3,
              items: [
                {
                  product: "½ kg de helado",
                  quantity: 1,
                  options: [...pick("Gustos", "Dulce de Leche Dios", "Chocolate Dios"), almendras],
                  notes: "Separar bien los gustos, por favor",
                },
              ],
            },
            {
              customer: ["5491123456701", "Camila", "Av. Coronel Díaz 2150, 5A, Palermo"],
              type: "DELIVERY",
              source: "WHATSAPP",
              path: ["RECEIVED"],
              minutesAgo: 1,
              items: [
                {
                  product: "¼ kg de helado",
                  quantity: 2,
                  options: pick("Gustos", "Cheesecake de Pistacho", "Lemon Pie", "Chocolate Dios"),
                },
              ],
            },
          ]
        : [
            {
              customer: ["5491165432101", "Bruno", "Av. Rivadavia 5100, 4D, Caballito"],
              type: "DELIVERY",
              source: "WHATSAPP",
              path: delivered,
              minutesAgo: 60,
              items: [
                {
                  product: "1 kg de helado",
                  quantity: 1,
                  options: pick(
                    "Gustos del kilo",
                    "Chocolate Dios",
                    "Dulce de Leche Dios",
                    "Sambayón",
                  ),
                },
              ],
            },
            {
              customer: ["5491165432102", "Florencia"],
              type: "TAKEAWAY",
              source: "MENU",
              path: pickedUp.slice(0, 4),
              minutesAgo: 15,
              items: [
                {
                  product: "½ kg de helado",
                  quantity: 1,
                  options: pick("Gustos", "Torta Tiramisú", "Chocolate Dubai"),
                },
              ],
            },
            {
              customer: ["5491165432103", "Lucas", "Formosa 150, Caballito"],
              type: "DELIVERY",
              source: "WHATSAPP",
              path: ["RECEIVED"],
              minutesAgo: 2,
              items: [
                {
                  product: "¼ kg de helado",
                  quantity: 1,
                  options: [...pick("Gustos", "Pistacho", "Lemon Pie"), pistachos],
                },
              ],
            },
          ];

    // Un cliente por teléfono; si repite, se reutiliza.
    const customers = new Map<string, { id: string; name: string; address: string | null }>();
    for (const {
      customer: [phone, name, address],
    } of orders) {
      if (customers.has(phone)) continue;
      const created = await prisma.customer.create({ data: { localId, phone, name, address } });
      customers.set(phone, { id: created.id, name, address: created.address });
    }

    // Quién crea el pedido según el canal; los cambios siguientes los hace el local desde el panel.
    const creator = { WHATSAPP: "AI", MENU: "CUSTOMER", STAFF: "USER" } as const;
    const now = Date.now();

    for (const [
      i,
      {
        customer: [phone],
        items,
        path,
        minutesAgo,
        ...order
      },
    ] of orders.entries()) {
      const customer = customers.get(phone)!;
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

    console.log(
      `Seed OK: "${local.name}" (/carta/${sede.slug}) con ${products.size} productos y ${orders.length} pedidos.`,
    );
  }

  console.log(
    `Usuario: ${ADMIN_EMAIL} · contraseña: ${
      adminPassword === DEV_PASSWORD ? DEV_PASSWORD : "la de SEED_ADMIN_PASSWORD"
    }`,
  );
} finally {
  await prisma.$disconnect();
}
