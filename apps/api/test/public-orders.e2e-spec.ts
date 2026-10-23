import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { createPrismaClient, type PrismaClient } from "@dash/db";
import request from "supertest";
import type { App } from "supertest/types.js";
import { AppModule } from "../src/app.module.js";

describe("Pedidos desde la carta online (e2e)", () => {
  let app: INestApplication<App>;
  let db: PrismaClient;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    db = createPrismaClient();
  });

  afterAll(async () => {
    await app.close();
    await db.$disconnect();
  });

  const api = () => request(app.getHttpServer());

  /** Un local con un latte (leche obligatoria), un roll con stock y una torta agotada. */
  async function setup(orderTypes: ("DELIVERY" | "TAKEAWAY")[] = ["DELIVERY", "TAKEAWAY"]) {
    const local = await db.local.create({
      data: { slug: `carta-${randomUUID()}`, name: "Café", orderTypes },
    });
    const leche = await db.optionGroup.create({
      data: {
        localId: local.id,
        name: "Leche",
        minSelect: 1,
        maxSelect: 1,
        options: {
          create: [
            { name: "Entera", priceDelta: 0, position: 0 },
            { name: "De avena", priceDelta: 900, position: 1 },
          ],
        },
      },
      include: { options: { orderBy: { position: "asc" } } },
    });
    const latte = await db.product.create({
      data: {
        localId: local.id,
        name: "Latte",
        price: 5500,
        optionGroups: { create: { groupId: leche.id } },
      },
    });
    const roll = await db.product.create({
      data: { localId: local.id, name: "Roll de Canela", price: 5500, stock: 1 },
    });
    const torta = await db.product.create({
      data: { localId: local.id, name: "Torta", price: 15000, available: false },
    });
    const [entera, avena] = leche.options;
    return { local, latte, roll, torta, entera: entera!, avena: avena! };
  }

  const customer = { name: "Sofía", phone: "+54 9 11 5555-1234" };

  it("crea el pedido con los precios de la carta y se puede seguir con el código", async () => {
    const { local, latte, avena } = await setup();

    const res = await api()
      .post(`/menu/${local.slug}/orders`)
      .send({
        type: "DELIVERY",
        customer,
        address: "Acoyte 120, 3B",
        notes: "Tocar timbre",
        // El precio que mande el cliente se ignora: lo calcula el servidor.
        items: [{ productId: latte.id, quantity: 2, optionIds: [avena.id], price: 1 }],
      })
      .expect(201);
    expect(res.body).toEqual({ number: 1, trackingCode: expect.any(String) });
    expect(res.body.trackingCode.length).toBeGreaterThanOrEqual(20);

    const order = await db.order.findUniqueOrThrow({
      where: { trackingCode: res.body.trackingCode },
      include: { items: true, events: true, customer: true },
    });
    expect(order).toMatchObject({ source: "MENU", status: "RECEIVED", type: "DELIVERY" });
    expect(order.total.toString()).toBe("12800");
    expect(order.items[0]).toMatchObject({ productName: "Latte", quantity: 2 });
    expect(order.items[0]!.unitPrice.toString()).toBe("6400");
    expect(order.items[0]!.options).toEqual([
      { group: "Leche", option: "De avena", priceDelta: 900 },
    ]);
    expect(order.events).toEqual([
      expect.objectContaining({ toStatus: "RECEIVED", actor: "CUSTOMER" }),
    ]);
    // El teléfono se guarda como lo usa WhatsApp: solo dígitos.
    expect(order.customer).toMatchObject({ phone: "5491155551234", address: "Acoyte 120, 3B" });

    const tracking = await api()
      .get(`/menu/${local.slug}/orders/${res.body.trackingCode}`)
      .expect(200);
    expect(tracking.body).toMatchObject({
      number: 1,
      status: "RECEIVED",
      customerName: "Sofía",
      total: "12800",
      events: [{ toStatus: "RECEIVED" }],
    });
    expect(JSON.stringify(tracking.body)).not.toContain("5491155551234");
  });

  it("valida lo que pide el cliente y explica qué está mal", async () => {
    const { local, latte, torta, entera } = await setup(["TAKEAWAY"]);
    const post = (body: object) => api().post(`/menu/${local.slug}/orders`).send(body);
    const item = { productId: latte.id, quantity: 1, optionIds: [entera.id] };

    // El local no hace envíos.
    const delivery = await post({
      type: "DELIVERY",
      customer,
      address: "Acoyte 120",
      items: [item],
    });
    expect(delivery.status).toBe(400);
    expect(delivery.body.message).toBe("Este local no hace envíos.");

    // Producto agotado y opción obligatoria sin elegir.
    const invalid = await post({
      type: "TAKEAWAY",
      customer,
      items: [
        { productId: torta.id, quantity: 1 },
        { productId: latte.id, quantity: 1 },
      ],
    });
    expect(invalid.status).toBe(400);
    expect(invalid.body.issues.map((issue: { path: string }) => issue.path)).toEqual([
      "items.0",
      "items.1",
    ]);
    expect(invalid.body.message).toContain("Torta está agotado.");

    // Datos del cliente.
    const noName = await post({
      type: "TAKEAWAY",
      customer: { name: "", phone: "1" },
      items: [item],
    });
    expect(noName.status).toBe(400);
    expect(noName.body.issues.map((issue: { path: string }) => issue.path)).toEqual([
      "customer.name",
      "customer.phone",
    ]);
    expect(await db.order.count({ where: { localId: local.id } })).toBe(0);
  });

  it("delivery sin dirección no pasa", async () => {
    const { local, latte, entera } = await setup();
    const res = await api()
      .post(`/menu/${local.slug}/orders`)
      .send({
        type: "DELIVERY",
        customer,
        items: [{ productId: latte.id, quantity: 1, optionIds: [entera.id] }],
      })
      .expect(400);
    expect(res.body.issues).toEqual([
      { path: "address", message: "Falta la dirección de entrega" },
    ]);
  });

  it("con el último en stock, dos clientes a la vez: uno lo consigue y el otro recibe un aviso", async () => {
    const { local, roll } = await setup();
    const order = () =>
      api()
        .post(`/menu/${local.slug}/orders`)
        .send({ type: "TAKEAWAY", customer, items: [{ productId: roll.id, quantity: 1 }] });

    const statuses = (await Promise.all([order(), order()])).map((res) => res.status).sort();
    expect(statuses[0]).toBe(201);
    expect([400, 409]).toContain(statuses[1]);
    const after = await db.product.findUniqueOrThrow({ where: { id: roll.id } });
    expect(after.stock).toBe(0);
    expect(await db.order.count({ where: { localId: local.id } })).toBe(1);
  });

  it("pedidos simultáneos reciben números distintos y correlativos", async () => {
    const { local, latte, entera } = await setup();
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        api()
          .post(`/menu/${local.slug}/orders`)
          .send({
            type: "TAKEAWAY",
            customer,
            items: [{ productId: latte.id, quantity: 1, optionIds: [entera.id] }],
          }),
      ),
    );
    expect(results.map((res) => res.status)).toEqual([201, 201, 201, 201, 201]);
    expect(results.map((res) => res.body.number).sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it("el seguimiento no muestra pedidos de otro local ni con un código inventado", async () => {
    const mine = await setup();
    const other = await setup();
    const created = await api()
      .post(`/menu/${mine.local.slug}/orders`)
      .send({
        type: "TAKEAWAY",
        customer,
        items: [{ productId: mine.latte.id, quantity: 1, optionIds: [mine.entera.id] }],
      })
      .expect(201);

    await api().get(`/menu/${other.local.slug}/orders/${created.body.trackingCode}`).expect(404);
    await api().get(`/menu/${mine.local.slug}/orders/inventado`).expect(404);
    // Tampoco se pueden pedir productos de otro local.
    await api()
      .post(`/menu/${other.local.slug}/orders`)
      .send({
        type: "TAKEAWAY",
        customer,
        items: [{ productId: mine.latte.id, quantity: 1, optionIds: [mine.entera.id] }],
      })
      .expect(400);
  });
});
