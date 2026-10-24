import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import {
  createPrismaClient,
  hashPassword,
  type OrderStatus,
  type OrderType,
  type PrismaClient,
} from "@dash/db";
import request from "supertest";
import type { App } from "supertest/types.js";
import { AppModule } from "../src/app.module.js";

describe("Pedidos (e2e)", () => {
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

  /** Un local con su dueño logueado. Cada test usa el suyo. */
  async function setup() {
    const email = `pedidos-${randomUUID()}@test.dev`;
    const local = await db.local.create({ data: { slug: `local-${randomUUID()}`, name: "Local" } });
    const user = await db.user.create({
      data: {
        email,
        name: "Encargada",
        passwordHash: await hashPassword("clave"),
        memberships: { create: { localId: local.id, role: "MANAGER" } },
      },
    });
    const login = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ email, password: "clave" })
      .expect(200);
    const auth = { Authorization: `Bearer ${login.body.token}` };

    let number = 0;
    const createOrder = (
      status: OrderStatus,
      type: OrderType = "DELIVERY",
      dates: { createdAt?: Date; updatedAt?: Date } = {},
    ) =>
      db.order.create({
        data: {
          localId: local.id,
          number: ++number,
          status,
          type,
          source: "WHATSAPP",
          total: 1000,
          ...dates,
          items: {
            create: [
              {
                productName: "Latte",
                unitPrice: 1000,
                quantity: 1,
                options: [{ group: "Leche", option: "Avena" }],
              },
            ],
          },
        },
      });
    return { local, user, auth, createOrder };
  }

  const api = () => request(app.getHttpServer());

  it("el tablero trae los pedidos en curso y los entregados hoy, con columna y acciones", async () => {
    const { local, auth, createOrder } = await setup();
    await createOrder("RECEIVED");
    await createOrder("PREPARING");
    await createOrder("ON_THE_WAY");
    await createOrder("DELIVERED");
    await createOrder("CANCELLED");
    await createOrder("REJECTED");
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    await createOrder("DELIVERED", "DELIVERY", { createdAt: twoDaysAgo, updatedAt: twoDaysAgo });

    const res = await api().get(`/locals/${local.id}/orders`).set(auth).expect(200);
    const summary = res.body.map((o: { status: string; column: string }) => [o.status, o.column]);
    expect(summary).toEqual([
      ["RECEIVED", "pending"],
      ["PREPARING", "preparing"],
      ["ON_THE_WAY", "on_the_way"],
      ["DELIVERED", "delivered"],
    ]);
    expect(res.body[0].allowedTransitions).toEqual(["ACCEPTED", "REJECTED"]);
    expect(res.body[0].items[0]).toMatchObject({ productName: "Latte", quantity: 1 });
  });

  it("cambia el estado y registra quién lo hizo", async () => {
    const { local, user, auth, createOrder } = await setup();
    const order = await createOrder("RECEIVED");

    const res = await api()
      .post(`/locals/${local.id}/orders/${order.id}/transition`)
      .set(auth)
      .send({ to: "ACCEPTED" })
      .expect(200);
    expect(res.body).toMatchObject({ status: "ACCEPTED", column: "preparing" });
    expect(res.body.allowedTransitions).toEqual(["PREPARING", "CANCELLED"]);
    expect(res.body.events).toEqual([
      expect.objectContaining({
        fromStatus: "RECEIVED",
        toStatus: "ACCEPTED",
        actor: "USER",
        actorUser: { name: user.name },
      }),
    ]);
  });

  it("rechaza transiciones que no corresponden", async () => {
    const { local, auth, createOrder } = await setup();
    const received = await createOrder("RECEIVED");
    const takeawayReady = await createOrder("READY", "TAKEAWAY");
    const delivered = await createOrder("DELIVERED");

    const base = `/locals/${local.id}/orders`;
    // Saltearse pasos.
    await api()
      .post(`${base}/${received.id}/transition`)
      .set(auth)
      .send({ to: "READY" })
      .expect(400);
    // Un retiro no sale "en camino".
    await api()
      .post(`${base}/${takeawayReady.id}/transition`)
      .set(auth)
      .send({ to: "ON_THE_WAY" })
      .expect(400);
    // Un pedido entregado ya no cambia.
    await api()
      .post(`${base}/${delivered.id}/transition`)
      .set(auth)
      .send({ to: "CANCELLED" })
      .expect(400);
    // Un estado que no existe.
    await api()
      .post(`${base}/${received.id}/transition`)
      .set(auth)
      .send({ to: "VOLANDO" })
      .expect(400);
  });

  it("dos cambios a la vez sobre el mismo pedido: uno gana y el otro no lo pisa", async () => {
    const { local, auth, createOrder } = await setup();
    const order = await createOrder("RECEIVED");
    const url = `/locals/${local.id}/orders/${order.id}/transition`;

    const [a, b] = await Promise.all([
      api().post(url).set(auth).send({ to: "ACCEPTED" }),
      api().post(url).set(auth).send({ to: "REJECTED" }),
    ]);
    const statuses = [a.status, b.status].sort();
    expect(statuses[0]).toBe(200);
    expect([400, 409]).toContain(statuses[1]);

    // Quedó un solo evento, consistente con el estado final.
    const final = await db.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { events: true },
    });
    expect(final.events).toHaveLength(1);
    expect(final.events[0]!.toStatus).toBe(final.status);
  });

  it("arrastrar a una columna aplica todos los pasos y los deja en la historia", async () => {
    const { local, auth, createOrder } = await setup();
    const order = await createOrder("RECEIVED", "TAKEAWAY");

    const res = await api()
      .post(`/locals/${local.id}/orders/${order.id}/move`)
      .set(auth)
      .send({ column: "ready" })
      .expect(200);
    expect(res.body).toMatchObject({ status: "READY", column: "ready" });
    expect(res.body.reachableColumns).toEqual(["delivered"]);
    expect(
      res.body.events.map((e: { fromStatus: string; toStatus: string }) => [
        e.fromStatus,
        e.toStatus,
      ]),
    ).toEqual([
      ["RECEIVED", "ACCEPTED"],
      ["ACCEPTED", "PREPARING"],
      ["PREPARING", "READY"],
    ]);
  });

  it("no se puede arrastrar hacia atrás ni a una columna que no corresponde", async () => {
    const { local, auth, createOrder } = await setup();
    const ready = await createOrder("READY", "TAKEAWAY");
    const base = `/locals/${local.id}/orders/${ready.id}/move`;

    await api().post(base).set(auth).send({ column: "preparing" }).expect(400);
    await api().post(base).set(auth).send({ column: "on_the_way" }).expect(400);
    await api().post(base).set(auth).send({ column: "ready" }).expect(400);
    await api().post(base).set(auth).send({ column: "cocina" }).expect(400);
    const unchanged = await db.order.findUniqueOrThrow({ where: { id: ready.id } });
    expect(unchanged.status).toBe("READY");
  });

  it("un pedido cargado desde el panel entra directo a la cocina y guarda al cliente", async () => {
    const { local, user, auth } = await setup();
    const latte = await db.product.create({
      data: { localId: local.id, name: "Latte", price: 5500 },
    });

    const res = await api()
      .post(`/locals/${local.id}/orders`)
      .set(auth)
      .send({
        type: "DELIVERY",
        customer: { name: "Ana", phone: "+54 9 11 2222-3333" },
        address: "Av. Rivadavia 5000",
        items: [{ productId: latte.id, quantity: 2 }],
      })
      .expect(201);
    expect(res.body).toMatchObject({
      number: 1,
      source: "STAFF",
      status: "PREPARING",
      column: "preparing",
      total: "11000",
      deliveryAddress: "Av. Rivadavia 5000",
      customer: { name: "Ana", phone: "5491122223333" },
    });
    expect(
      res.body.events.map((e: { toStatus: string; actor: string; actorUser: unknown }) => [
        e.toStatus,
        e.actor,
        e.actorUser,
      ]),
    ).toEqual([
      ["RECEIVED", "USER", { name: user.name }],
      ["ACCEPTED", "USER", { name: user.name }],
      ["PREPARING", "USER", { name: user.name }],
    ]);

    // El cliente queda para la próxima: se lo encuentra por teléfono o por nombre.
    const byPhone = await api().get(`/locals/${local.id}/customers?q=2222`).set(auth).expect(200);
    expect(byPhone.body).toEqual([
      {
        id: expect.any(String),
        name: "Ana",
        phone: "5491122223333",
        address: "Av. Rivadavia 5000",
        orders: 1,
      },
    ]);
    const byName = await api().get(`/locals/${local.id}/customers?q=an`).set(auth).expect(200);
    expect(byName.body.map((c: { name: string }) => c.name)).toEqual(["Ana"]);
  });

  it("en el mostrador alcanza con un nombre, y se puede dejar en Pendiente", async () => {
    const { local, auth } = await setup();
    const roll = await db.product.create({
      data: { localId: local.id, name: "Roll", price: 5500 },
    });

    const res = await api()
      .post(`/locals/${local.id}/orders`)
      .set(auth)
      .send({
        type: "TAKEAWAY",
        customer: { name: "Chica de rulos", phone: "" },
        items: [{ productId: roll.id, quantity: 1 }],
        sendToKitchen: false,
      })
      .expect(201);
    expect(res.body).toMatchObject({
      status: "RECEIVED",
      column: "pending",
      customer: { name: "Chica de rulos", phone: null },
    });
    expect(await db.customer.count({ where: { localId: local.id } })).toBe(0);

    // Una modalidad que el local no tiene activa.
    await api()
      .post(`/locals/${local.id}/orders`)
      .set(auth)
      .send({ type: "DINE_IN", items: [{ productId: roll.id, quantity: 1 }] })
      .expect(400);
  });

  it("no se puede ver ni tocar un pedido de otro local", async () => {
    const mine = await setup();
    const other = await setup();
    const foreign = await other.createOrder("RECEIVED");

    await api().get(`/locals/${other.local.id}/orders`).set(mine.auth).expect(404);
    await api()
      .post(`/locals/${mine.local.id}/orders/${foreign.id}/transition`)
      .set(mine.auth)
      .send({ to: "ACCEPTED" })
      .expect(404);
    await api()
      .post(`/locals/${mine.local.id}/orders/${foreign.id}/move`)
      .set(mine.auth)
      .send({ column: "preparing" })
      .expect(404);
    await api().get(`/locals/${mine.local.id}/orders/${foreign.id}`).set(mine.auth).expect(404);
    // Ni cargar pedidos ni buscar clientes en un local ajeno.
    await api()
      .post(`/locals/${other.local.id}/orders`)
      .set(mine.auth)
      .send({ type: "TAKEAWAY", items: [{ productId: "x", quantity: 1 }] })
      .expect(404);
    await api().get(`/locals/${other.local.id}/customers?q=11`).set(mine.auth).expect(404);
  });
});
