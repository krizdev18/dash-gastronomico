import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { createPrismaClient, hashPassword, type PrismaClient, type Role } from "@dash/db";
import request from "supertest";
import type { App } from "supertest/types.js";
import { AppModule } from "../src/app.module.js";

describe("Mesas (e2e)", () => {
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

  async function login(localId: string, role: Role) {
    const email = `mesas-${randomUUID()}@test.dev`;
    await db.user.create({
      data: {
        email,
        name: role === "CASHIER" ? "Cajero" : "Encargada",
        passwordHash: await hashPassword("clave"),
        memberships: { create: { localId, role } },
      },
    });
    const res = await api().post("/auth/login").send({ email, password: "clave" }).expect(200);
    return { Authorization: `Bearer ${res.body.token}` };
  }

  /** Un local con mesas activas, una encargada logueada y un producto para pedir. */
  async function setup() {
    const local = await db.local.create({
      data: {
        slug: `local-${randomUUID()}`,
        name: "Local",
        modules: ["TAKEAWAY", "DINE_IN"],
        orderTypes: ["TAKEAWAY", "DINE_IN"],
      },
    });
    const auth = await login(local.id, "MANAGER");
    const product = await db.product.create({
      data: { localId: local.id, name: "Milanesa", price: 12000 },
    });
    const base = `/locals/${local.id}`;
    return { local, auth, product, base };
  }

  /** Un sector con mesas creadas por la API (nombre y lugar automáticos). */
  async function salon(base: string, auth: Record<string, string>, tables: number, columns = 3) {
    const area = await api()
      .post(`${base}/table-areas`)
      .set(auth)
      .send({ name: "Salón", columns })
      .expect(201);
    const created = [];
    for (let i = 0; i < tables; i++) {
      const res = await api()
        .post(`${base}/tables`)
        .set(auth)
        .send({ areaId: area.body.id })
        .expect(201);
      created.push(res.body);
    }
    return { area: area.body, tables: created };
  }

  it("las mesas nuevas toman el número que sigue y la primera celda libre", async () => {
    const { base, auth } = await setup();
    const { tables } = await salon(base, auth, 4, 3);

    expect(tables.map((t: { name: string; x: number; y: number }) => [t.name, t.x, t.y])).toEqual([
      ["1", 0, 0],
      ["2", 1, 0],
      ["3", 2, 0],
      ["4", 0, 1],
    ]);

    const floor = await api().get(`${base}/tables`).set(auth).expect(200);
    expect(floor.body.areas).toHaveLength(1);
    expect(floor.body.areas[0]).toMatchObject({ name: "Salón", columns: 3, rows: 2 });
    expect(floor.body.areas[0].tables.every((t: { session: unknown }) => t.session === null)).toBe(
      true,
    );
  });

  it("no deja repetir nombres y avisa en qué campo", async () => {
    const { base, auth } = await setup();
    const { area } = await salon(base, auth, 1);

    const res = await api()
      .post(`${base}/tables`)
      .set(auth)
      .send({ areaId: area.id, name: "1" })
      .expect(409);
    expect(res.body.issues).toEqual([{ path: "name", message: "Ya hay una mesa “1”." }]);
    await api().post(`${base}/table-areas`).set(auth).send({ name: "Salón" }).expect(409);
  });

  it("al mover una mesa a una celda ocupada, intercambian lugar", async () => {
    const { base, auth } = await setup();
    const { area, tables } = await salon(base, auth, 2);
    const [uno, dos] = tables;

    await api()
      .post(`${base}/tables/${uno.id}/place`)
      .set(auth)
      .send({ areaId: area.id, x: 1, y: 0 })
      .expect(200);

    const moved = await db.table.findMany({ where: { areaId: area.id }, orderBy: { name: "asc" } });
    expect(moved.map((t) => [t.name, t.x, t.y])).toEqual([
      ["1", 1, 0],
      ["2", 0, 0],
    ]);
    expect(dos.id).toBe(moved[1]!.id);

    // Fuera de la cuadrícula, no.
    await api()
      .post(`${base}/tables/${uno.id}/place`)
      .set(auth)
      .send({ areaId: area.id, x: 5, y: 0 })
      .expect(400);
  });

  it("al angostar un sector, las mesas que quedan afuera se reubican", async () => {
    const { base, auth } = await setup();
    const { area } = await salon(base, auth, 3, 3);

    const res = await api()
      .patch(`${base}/table-areas/${area.id}`)
      .set(auth)
      .send({ columns: 2 })
      .expect(200);
    const tables = res.body.areas[0].tables.map((t: { name: string; x: number; y: number }) => [
      t.name,
      t.x,
      t.y,
    ]);
    expect(tables).toEqual([
      ["1", 0, 0],
      ["2", 1, 0],
      ["3", 0, 1],
    ]);
  });

  it("caja no arma el salón, pero sí abre y marca mesas", async () => {
    const { local, base, auth } = await setup();
    const { area, tables } = await salon(base, auth, 1);
    const cashier = await login(local.id, "CASHIER");

    await api().post(`${base}/tables`).set(cashier).send({ areaId: area.id }).expect(403);
    await api().delete(`${base}/tables/${tables[0].id}`).set(cashier).expect(403);

    const opened = await api()
      .post(`${base}/tables/${tables[0].id}/open`)
      .set(cashier)
      .send({ guests: 2 })
      .expect(201);
    expect(opened.body.session).toMatchObject({ status: "SEATED", guests: 2, next: "ATTENDED" });
  });

  it("recorrido completo: llegan, los atienden, piden, comen y se cierra la cuenta", async () => {
    const { base, auth, product } = await setup();
    const {
      tables: [mesa],
    } = await salon(base, auth, 1);
    const url = `${base}/tables/${mesa.id}`;

    await api().post(`${url}/open`).set(auth).send({}).expect(201);
    // Una mesa no se ocupa dos veces.
    await api().post(`${url}/open`).set(auth).send({}).expect(409);

    const attended = await api()
      .post(`${url}/status`)
      .set(auth)
      .send({ status: "ATTENDED" })
      .expect(200);
    expect(attended.body.session.status).toBe("ATTENDED");

    // Cargar un pedido para la mesa la deja en "Pidió" y el tablero muestra la mesa.
    const order = await api()
      .post(`${base}/orders`)
      .set(auth)
      .send({ type: "DINE_IN", tableId: mesa.id, items: [{ productId: product.id, quantity: 2 }] })
      .expect(201);
    expect(order.body).toMatchObject({
      status: "PREPARING",
      table: { id: mesa.id, name: "1" },
    });
    let detail = await api().get(url).set(auth).expect(200);
    expect(detail.body.session).toMatchObject({
      status: "ORDERED",
      orders: 1,
      inKitchen: 1,
      total: "24000",
    });
    expect(detail.body.session.orderList).toHaveLength(1);

    // Con un pedido en la cocina no se puede cerrar.
    const blocked = await api().post(`${url}/close`).set(auth).expect(409);
    expect(blocked.body.message).toContain("en la cocina");

    // La cocina lo entrega: están comiendo.
    await api()
      .post(`${base}/orders/${order.body.id}/move`)
      .set(auth)
      .send({ column: "delivered" })
      .expect(200);
    detail = await api().get(url).set(auth).expect(200);
    expect(detail.body.session).toMatchObject({ status: "SERVED", inKitchen: 0 });

    await api().post(`${url}/status`).set(auth).send({ status: "BILL_REQUESTED" }).expect(200);
    const closed = await api().post(`${url}/close`).set(auth).expect(200);
    expect(closed.body).toEqual({ total: "24000" });

    // Queda libre, y la ocupación cerrada guarda la cuenta.
    detail = await api().get(url).set(auth).expect(200);
    expect(detail.body.session).toBeNull();
    const history = await db.tableSession.findFirstOrThrow({ where: { tableId: mesa.id } });
    expect(history.closedAt).not.toBeNull();
    expect(history.total?.toString()).toBe("24000");
    await api().post(`${url}/close`).set(auth).expect(409);
  });

  it("un pedido para una mesa libre la ocupa; lo listo se entrega al cerrar", async () => {
    const { base, auth, product } = await setup();
    const {
      tables: [mesa],
    } = await salon(base, auth, 1);

    const order = await api()
      .post(`${base}/orders`)
      .set(auth)
      .send({ type: "DINE_IN", tableId: mesa.id, items: [{ productId: product.id, quantity: 1 }] })
      .expect(201);
    const floor = await api().get(`${base}/tables`).set(auth).expect(200);
    expect(floor.body.areas[0].tables[0].session).toMatchObject({ status: "ORDERED", orders: 1 });

    await api()
      .post(`${base}/orders/${order.body.id}/move`)
      .set(auth)
      .send({ column: "ready" })
      .expect(200);
    // Listo pero sin llevar: todavía no están comiendo.
    const detail = await api().get(`${base}/tables/${mesa.id}`).set(auth).expect(200);
    expect(detail.body.session).toMatchObject({ status: "ORDERED", ready: 1 });

    await api().post(`${base}/tables/${mesa.id}/close`).set(auth).expect(200);
    const delivered = await db.order.findUniqueOrThrow({
      where: { id: order.body.id },
      include: { events: { orderBy: { createdAt: "desc" }, take: 1 } },
    });
    expect(delivered.status).toBe("DELIVERED");
    expect(delivered.events[0]).toMatchObject({
      toStatus: "DELIVERED",
      note: "Entregado al cerrar la mesa",
    });
  });

  it("solo los pedidos para comer en el local van a una mesa, y no se borra una mesa ocupada", async () => {
    const { base, auth, product } = await setup();
    const {
      area,
      tables: [mesa],
    } = await salon(base, auth, 1);

    await api()
      .post(`${base}/orders`)
      .set(auth)
      .send({ type: "TAKEAWAY", tableId: mesa.id, items: [{ productId: product.id, quantity: 1 }] })
      .expect(400);

    await api().post(`${base}/tables/${mesa.id}/open`).set(auth).send({}).expect(201);
    await api().delete(`${base}/tables/${mesa.id}`).set(auth).expect(409);
    await api().delete(`${base}/table-areas/${area.id}`).set(auth).expect(409);
  });

  it("las mesas de otro local no se ven ni se tocan", async () => {
    const mine = await setup();
    const other = await setup();
    const {
      tables: [ajena],
    } = await salon(other.base, other.auth, 1);

    await api().get(`${other.base}/tables`).set(mine.auth).expect(404);
    // Desde mi local, la mesa del otro no existe.
    await api().get(`${mine.base}/tables/${ajena.id}`).set(mine.auth).expect(404);
    await api().post(`${mine.base}/tables/${ajena.id}/open`).set(mine.auth).send({}).expect(404);
    await api()
      .post(`${mine.base}/orders`)
      .set(mine.auth)
      .send({
        type: "DINE_IN",
        tableId: ajena.id,
        items: [{ productId: mine.product.id, quantity: 1 }],
      })
      .expect(404);
  });
});
