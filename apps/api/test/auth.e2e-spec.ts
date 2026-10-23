import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { createPrismaClient, hashPassword, type PrismaClient } from "@dash/db";
import request from "supertest";
import type { App } from "supertest/types.js";
import { AppModule } from "../src/app.module.js";

describe("Login (e2e)", () => {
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
  const password = "una-clave-larga";

  /** Usuario dueño de un local nuevo. Cada test usa los suyos. */
  async function createOwner() {
    const email = `dueno-${randomUUID()}@test.dev`;
    const local = await db.local.create({
      data: { slug: `local-${randomUUID()}`, name: "Mi local" },
    });
    const user = await db.user.create({
      data: {
        email,
        name: "Dueño",
        passwordHash: await hashPassword(password),
        memberships: { create: { localId: local.id, role: "OWNER" } },
      },
    });
    return { email, user, local };
  }

  async function login(email: string) {
    const res = await api().post("/auth/login").send({ email, password }).expect(200);
    return res.body.token as string;
  }

  it("entra con email y contraseña, y /auth/me devuelve sus locales", async () => {
    const { email, local } = await createOwner();
    // El email no distingue mayúsculas.
    const token = await login(email.toUpperCase());

    const me = await api().get("/auth/me").set("Authorization", `Bearer ${token}`).expect(200);
    expect(me.body).toMatchObject({ email, memberships: [{ localId: local.id, role: "OWNER" }] });
    expect(me.body.memberships[0].local).toMatchObject({ name: "Mi local", slug: local.slug });
    expect(me.body.passwordHash).toBeUndefined();
  });

  it("una contraseña guardada con parámetros viejos sigue sirviendo y se actualiza al entrar", async () => {
    const { email, user } = await createOwner();
    // Hash con los parámetros anteriores (N=2^17, r=8, p=1), como el de la demo publicada.
    const { scryptSync, randomBytes } = await import("node:crypto");
    const salt = randomBytes(16);
    const old = scryptSync(password, salt, 64, {
      N: 2 ** 17,
      r: 8,
      p: 1,
      maxmem: 256 * 2 ** 17 * 8,
    });
    const oldHash = ["scrypt", 2 ** 17, 8, 1, salt.toString("base64"), old.toString("base64")].join(
      "$",
    );
    await db.user.update({ where: { id: user.id }, data: { passwordHash: oldHash } });

    await login(email);
    const updated = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(updated.passwordHash.startsWith("scrypt$32768$8$3$")).toBe(true);
    await login(email); // y con el hash nuevo también entra
  });

  it("rechaza contraseña incorrecta y email inexistente con el mismo mensaje", async () => {
    const { email } = await createOwner();
    const wrong = await api().post("/auth/login").send({ email, password: "otra" }).expect(401);
    const unknown = await api()
      .post("/auth/login")
      .send({ email: `nadie-${randomUUID()}@test.dev`, password })
      .expect(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });

  it("sin sesión, el panel responde 401; la carta pública sigue abierta", async () => {
    const { local } = await createOwner();
    await api().get(`/locals/${local.id}`).expect(401);
    await api()
      .get(`/locals/${local.id}/products`)
      .set("Authorization", "Bearer inventado")
      .expect(401);
    await api().get(`/menu/${local.slug}`).expect(200);
  });

  it("un usuario no puede entrar a un local que no es suyo", async () => {
    const owner = await createOwner();
    const other = await createOwner();
    const token = await login(owner.email);
    await api()
      .get(`/locals/${owner.local.id}`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    await api()
      .get(`/locals/${other.local.id}/products`)
      .set("Authorization", `Bearer ${token}`)
      .expect(404);
  });

  it("después del logout el token deja de servir", async () => {
    const { email } = await createOwner();
    const token = await login(email);
    await api().post("/auth/logout").set("Authorization", `Bearer ${token}`).expect(204);
    await api().get("/auth/me").set("Authorization", `Bearer ${token}`).expect(401);
  });

  it("una sesión vencida no sirve", async () => {
    const { email, user } = await createOwner();
    const token = await login(email);
    await db.session.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    await api().get("/auth/me").set("Authorization", `Bearer ${token}`).expect(401);
  });

  it("bloquea la cuenta después de 5 intentos fallidos seguidos", async () => {
    const { email, user } = await createOwner();
    for (let i = 0; i < 5; i++) {
      await api().post("/auth/login").send({ email, password: "mal" }).expect(401);
    }
    // Ni siquiera con la contraseña correcta: hay que esperar.
    await api().post("/auth/login").send({ email, password }).expect(429);

    // Pasado el bloqueo, vuelve a entrar.
    await db.user.update({
      where: { id: user.id },
      data: { lockedUntil: new Date(Date.now() - 1000) },
    });
    await api().post("/auth/login").send({ email, password }).expect(200);
  });

  it("los ingresos correctos no cuentan: varios empleados pueden entrar con la misma cuenta", async () => {
    const { email } = await createOwner();
    for (let i = 0; i < 8; i++) await login(email);
  });

  it("un ingreso correcto reinicia el contador de fallidos", async () => {
    const { email } = await createOwner();
    for (let i = 0; i < 4; i++) {
      await api().post("/auth/login").send({ email, password: "mal" }).expect(401);
    }
    await login(email);
    for (let i = 0; i < 4; i++) {
      await api().post("/auth/login").send({ email, password: "mal" }).expect(401);
    }
    await login(email);
  });
});
