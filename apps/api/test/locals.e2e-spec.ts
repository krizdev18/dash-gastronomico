import { randomUUID } from "node:crypto";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { Test } from "@nestjs/testing";
import { createPrismaClient, hashPassword, type PrismaClient } from "@dash/db";
import request from "supertest";
import { AppModule } from "../src/app.module.js";

// Un PNG de 1×1 transparente.
const PNG_1PX =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

describe("Registro, alta de local y ajustes (e2e)", () => {
  let app: NestExpressApplication;
  let db: PrismaClient;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>();
    app.useBodyParser("json", { limit: "1mb" });
    await app.init();
    db = createPrismaClient();
  });

  afterAll(async () => {
    await app.close();
    await db.$disconnect();
  });

  const api = () => request(app.getHttpServer());

  /** Se registra alguien nuevo y queda con la sesión iniciada. */
  async function register(name = "Ana Dueña") {
    const email = `duena-${randomUUID()}@test.dev`;
    const res = await api()
      .post("/auth/register")
      .send({ name, email, password: "una-clave-larga" })
      .expect(201);
    return { email, auth: { Authorization: `Bearer ${res.body.token}` } };
  }

  it("alguien se registra, crea su local y queda como dueño", async () => {
    const { email, auth } = await register();
    const me = await api().get("/auth/me").set(auth).expect(200);
    expect(me.body).toMatchObject({ email, name: "Ana Dueña", memberships: [] });

    const name = `Pizzería Ñoño ${randomUUID().slice(0, 4)}`;
    const created = await api()
      .post("/locals")
      .set(auth)
      .send({ name, orderTypes: ["TAKEAWAY", "DELIVERY"], whatsappPhone: "+54 9 11 4444-5555" })
      .expect(201);
    expect(created.body).toMatchObject({
      name,
      slug: expect.stringMatching(/^pizzeria-nono-[a-z0-9]{4}$/),
      orderTypes: ["TAKEAWAY", "DELIVERY"],
      whatsappPhone: "5491144445555",
      branding: { primaryColor: "#c2381f" },
      agentSettings: { name, tone: expect.any(String) },
      openingHours: [],
    });

    const after = await api().get("/auth/me").set(auth).expect(200);
    expect(after.body.memberships).toEqual([
      expect.objectContaining({ localId: created.body.id, role: "OWNER" }),
    ]);
    // La carta pública ya existe, vacía.
    await api().get(`/menu/${created.body.slug}`).expect(200);
  });

  it("valida el registro y no deja dos cuentas con el mismo email", async () => {
    const { email } = await register();
    const again = await api()
      .post("/auth/register")
      .send({ name: "Otra", email: email.toUpperCase(), password: "otra-clave-larga" })
      .expect(409);
    expect(again.body.issues).toEqual([
      { path: "email", message: "Ya hay una cuenta con ese email" },
    ]);
    const weak = await api()
      .post("/auth/register")
      .send({ name: "A", email: "no-es-email", password: "corta" })
      .expect(400);
    expect(weak.body.issues.map((i: { path: string }) => i.path)).toEqual([
      "name",
      "email",
      "password",
    ]);
    // Sin sesión no se crean locales.
    await api()
      .post("/locals")
      .send({ name: "X", orderTypes: ["TAKEAWAY"] })
      .expect(401);
  });

  it("el link de la carta: se sugiere uno libre y no se repite", async () => {
    const { auth } = await register();
    const slug = `cafe-${randomUUID().slice(0, 6)}`;
    expect((await api().get(`/locals/slug-disponible?slug=${slug}`).set(auth)).body).toEqual({
      available: true,
    });
    await api()
      .post("/locals")
      .set(auth)
      .send({ name: "Café", slug, orderTypes: ["TAKEAWAY"] })
      .expect(201);
    const taken = await api().get(`/locals/slug-disponible?slug=${slug}`).set(auth).expect(200);
    expect(taken.body).toEqual({
      available: false,
      reason: "Ya lo usa otro local",
      suggestion: `${slug}-2`,
    });
    const reserved = await api().get("/locals/slug-disponible?slug=panel").set(auth).expect(200);
    expect(reserved.body).toMatchObject({ available: false, reason: "Ese link está reservado" });
    const dup = await api()
      .post("/locals")
      .set(auth)
      .send({ name: "Otro", slug, orderTypes: ["TAKEAWAY"] })
      .expect(409);
    expect(dup.body.issues).toEqual([{ path: "slug", message: "Ese link ya lo usa otro local" }]);
  });

  it("los ajustes cambian marca, agente y horarios; la carta y el agente los toman", async () => {
    const { auth } = await register();
    const { body: local } = await api()
      .post("/locals")
      .set(auth)
      .send({ name: "Bar Test", orderTypes: ["TAKEAWAY"] })
      .expect(201);

    const updated = await api()
      .patch(`/locals/${local.id}`)
      .set(auth)
      .send({
        branding: { primaryColor: "#123456", tagline: "el mejor bar" },
        agent: { tone: "formal", address: "Corrientes 1234" },
        orderTypes: ["TAKEAWAY", "DINE_IN"],
      })
      .expect(200);
    expect(updated.body.branding).toEqual({
      primaryColor: "#123456",
      secondaryColor: "#1f3a33",
      backgroundColor: "#f6f2ea",
      tagline: "el mejor bar",
    });
    expect(updated.body.agentSettings).toEqual({
      name: "Bar Test",
      tone: "formal",
      address: "Corrientes 1234",
    });
    expect(updated.body.modules).toEqual(["TAKEAWAY", "DINE_IN"]);

    // Horarios: dos turnos el lunes; se reemplazan todos juntos.
    const hours = [
      { dayOfWeek: 1, opensAt: "12:00", closesAt: "15:00" },
      { dayOfWeek: 1, opensAt: "20:00", closesAt: "23:30" },
    ];
    const withHours = await api()
      .put(`/locals/${local.id}/hours`)
      .set(auth)
      .send(hours)
      .expect(200);
    expect(withHours.body.openingHours).toEqual(hours);
    // Turnos que se pisan o al revés, no.
    await api()
      .put(`/locals/${local.id}/hours`)
      .set(auth)
      .send([
        { dayOfWeek: 2, opensAt: "12:00", closesAt: "16:00" },
        { dayOfWeek: 2, opensAt: "15:00", closesAt: "18:00" },
      ])
      .expect(400);
    await api()
      .put(`/locals/${local.id}/hours`)
      .set(auth)
      .send([{ dayOfWeek: 3, opensAt: "20:00", closesAt: "10:00" }])
      .expect(400);

    const menu = await api().get(`/menu/${local.slug}`).expect(200);
    expect(menu.body.local).toMatchObject({
      branding: { primaryColor: "#123456", tagline: "el mejor bar" },
      openingHours: hours,
    });
  });

  it("el logo se sube, se ve en la carta y se puede sacar", async () => {
    const { auth } = await register();
    const { body: local } = await api()
      .post("/locals")
      .set(auth)
      .send({ name: "Logo Test", orderTypes: ["TAKEAWAY"] })
      .expect(201);

    const withLogo = await api()
      .put(`/locals/${local.id}/logo`)
      .set(auth)
      .send({ dataUrl: `data:image/png;base64,${PNG_1PX}` })
      .expect(200);
    expect(withLogo.body.branding.logoUrl).toMatch(
      new RegExp(`^/media/${local.slug}/logo\\?v=\\d+$`),
    );

    const image = await api().get(`/menu/${local.slug}/logo`).expect(200);
    expect(image.headers["content-type"]).toBe("image/png");
    expect(Buffer.from(image.body).equals(Buffer.from(PNG_1PX, "base64"))).toBe(true);
    const menu = await api().get(`/menu/${local.slug}`).expect(200);
    expect(menu.body.local.branding.logoUrl).toBe(withLogo.body.branding.logoUrl);

    // Otra cosa que no sea imagen, no.
    await api()
      .put(`/locals/${local.id}/logo`)
      .set(auth)
      .send({ dataUrl: "data:text/html;base64,PGgxPmhvbGE8L2gxPg==" })
      .expect(400);

    const removed = await api().delete(`/locals/${local.id}/logo`).set(auth).expect(200);
    expect(removed.body.branding.logoUrl).toBeUndefined();
    await api().get(`/menu/${local.slug}/logo`).expect(404);
  });

  it("caja y cocina ven el local pero no cambian los ajustes; otro dueño ni lo ve", async () => {
    const owner = await register();
    const { body: local } = await api()
      .post("/locals")
      .set(owner.auth)
      .send({ name: "Roles Test", orderTypes: ["TAKEAWAY"] })
      .expect(201);

    const email = `cocina-${randomUUID()}@test.dev`;
    await db.user.create({
      data: {
        email,
        name: "Cocina",
        passwordHash: await hashPassword("clave-cocina"),
        memberships: { create: { localId: local.id, role: "KITCHEN" } },
      },
    });
    const login = await api().post("/auth/login").send({ email, password: "clave-cocina" });
    const kitchen = { Authorization: `Bearer ${login.body.token}` };
    await api().get(`/locals/${local.id}`).set(kitchen).expect(200);
    await api().patch(`/locals/${local.id}`).set(kitchen).send({ name: "Hackeado" }).expect(403);
    await api().put(`/locals/${local.id}/hours`).set(kitchen).send([]).expect(403);

    const stranger = await register();
    await api().patch(`/locals/${local.id}`).set(stranger.auth).send({ name: "X" }).expect(404);
  });
});
