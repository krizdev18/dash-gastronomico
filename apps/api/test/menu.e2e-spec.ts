import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { createPrismaClient, hashPassword, type PrismaClient } from "@dash/db";
import request from "supertest";
import type { App } from "supertest/types.js";
import { AppModule } from "../src/app.module.js";

describe("Carta (e2e)", () => {
  let app: INestApplication<App>;
  let db: PrismaClient;
  let userId: string;
  let token: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    db = createPrismaClient();

    // Un usuario de prueba que es dueño de cada local que crean los tests.
    const email = `carta-${randomUUID()}@test.dev`;
    const user = await db.user.create({
      data: { email, name: "Test", passwordHash: await hashPassword("clave-de-prueba") },
    });
    userId = user.id;
    const login = await request(app.getHttpServer())
      .post("/auth/login")
      .send({ email, password: "clave-de-prueba" })
      .expect(200);
    token = login.body.token;
  });

  afterAll(async () => {
    await app.close();
    await db.$disconnect();
  });

  // Cada test crea sus propios locales, así no dependen entre sí.
  const createLocal = async (data: { active?: boolean } = {}) => {
    const local = await db.local.create({
      data: { slug: `local-${randomUUID()}`, name: "Local de prueba", ...data },
    });
    await db.membership.create({ data: { userId, localId: local.id, role: "OWNER" } });
    return local;
  };
  // Todas las llamadas van con la sesión del usuario de prueba.
  const api = () => {
    const server = request(app.getHttpServer());
    const auth = { Authorization: `Bearer ${token}` };
    return {
      get: (url: string) => server.get(url).set(auth),
      post: (url: string) => server.post(url).set(auth),
      patch: (url: string) => server.patch(url).set(auth),
      delete: (url: string) => server.delete(url).set(auth),
    };
  };

  describe("local", () => {
    it("devuelve los datos del local para el panel", async () => {
      const local = await createLocal();
      const res = await api().get(`/locals/${local.id}`).expect(200);
      expect(res.body).toMatchObject({ id: local.id, slug: local.slug, name: local.name });
      await api().get("/locals/no-existe").expect(404);
    });
  });

  describe("categorías", () => {
    it("crea, lista, edita y borra", async () => {
      const { id: localId } = await createLocal();
      const base = `/locals/${localId}/categories`;

      const pizzas = await api().post(base).send({ name: "Pizzas" }).expect(201);
      const bebidas = await api().post(base).send({ name: "Bebidas" }).expect(201);
      expect(pizzas.body).toMatchObject({ name: "Pizzas", position: 0, localId });
      expect(bebidas.body.position).toBe(1);

      await api()
        .patch(`${base}/${bebidas.body.id}`)
        .send({ name: "Bebidas frías", position: 0 })
        .expect(200);
      const list = await api().get(base).expect(200);
      expect(list.body.map((c: { name: string }) => c.name)).toEqual(["Bebidas frías", "Pizzas"]);

      await api().delete(`${base}/${pizzas.body.id}`).expect(204);
      await api().patch(`${base}/${pizzas.body.id}`).send({ name: "x" }).expect(404);
    });

    it("rechaza datos inválidos con el detalle del campo", async () => {
      const { id: localId } = await createLocal();
      const res = await api()
        .post(`/locals/${localId}/categories`)
        .send({ name: "  " })
        .expect(400);
      expect(res.body.issues).toEqual([expect.objectContaining({ path: "name" })]);
    });

    it("responde 404 si el local no existe", async () => {
      await api().get("/locals/no-existe/categories").expect(404);
    });
  });

  describe("productos y grupos de opciones", () => {
    it("crea un producto con sus grupos de opciones en orden", async () => {
      const { id: localId } = await createLocal();
      const size = await api()
        .post(`/locals/${localId}/option-groups`)
        .send({
          name: "Tamaño",
          minSelect: 1,
          maxSelect: 1,
          options: [{ name: "Chica" }, { name: "Grande", priceDelta: 4500 }],
        })
        .expect(201);
      const extras = await api()
        .post(`/locals/${localId}/option-groups`)
        .send({ name: "Extras", maxSelect: 3, options: [{ name: "Aceitunas", priceDelta: 600 }] })
        .expect(201);
      const category = await api()
        .post(`/locals/${localId}/categories`)
        .send({ name: "Pizzas" })
        .expect(201);

      const created = await api()
        .post(`/locals/${localId}/products`)
        .send({
          name: "Muzzarella",
          price: 9500,
          categoryId: category.body.id,
          optionGroupIds: [size.body.id, extras.body.id],
        })
        .expect(201);

      const product = await api().get(`/locals/${localId}/products/${created.body.id}`).expect(200);
      expect(Number(product.body.price)).toBe(9500);
      expect(product.body.optionGroups.map((g: { name: string }) => g.name)).toEqual([
        "Tamaño",
        "Extras",
      ]);
      expect(product.body.optionGroups[0].options.map((o: { name: string }) => o.name)).toEqual([
        "Chica",
        "Grande",
      ]);
    });

    it("reemplaza los grupos de un producto al editarlo", async () => {
      const { id: localId } = await createLocal();
      const a = await api()
        .post(`/locals/${localId}/option-groups`)
        .send({ name: "A" })
        .expect(201);
      const b = await api()
        .post(`/locals/${localId}/option-groups`)
        .send({ name: "B" })
        .expect(201);
      const product = await api()
        .post(`/locals/${localId}/products`)
        .send({ name: "Fugazzeta", price: 12000, optionGroupIds: [a.body.id] })
        .expect(201);

      const updated = await api()
        .patch(`/locals/${localId}/products/${product.body.id}`)
        .send({ available: false, optionGroupIds: [b.body.id, a.body.id] })
        .expect(200);
      expect(updated.body.available).toBe(false);
      expect(updated.body.optionGroups.map((g: { name: string }) => g.name)).toEqual(["B", "A"]);
    });

    it("valida que minSelect no supere a maxSelect", async () => {
      const { id: localId } = await createLocal();
      await api()
        .post(`/locals/${localId}/option-groups`)
        .send({ name: "Gustos", minSelect: 3, maxSelect: 2 })
        .expect(400);

      const group = await api()
        .post(`/locals/${localId}/option-groups`)
        .send({ name: "Gustos", minSelect: 1, maxSelect: 3 })
        .expect(201);
      await api()
        .patch(`/locals/${localId}/option-groups/${group.body.id}`)
        .send({ maxSelect: 0 })
        .expect(400);
      await api()
        .patch(`/locals/${localId}/option-groups/${group.body.id}`)
        .send({ minSelect: 4 })
        .expect(400);
      await api()
        .patch(`/locals/${localId}/option-groups/${group.body.id}`)
        .send({ maxSelect: 2 })
        .expect(200);
    });

    it("agrega, edita y borra opciones de un grupo", async () => {
      const { id: localId } = await createLocal();
      const group = await api()
        .post(`/locals/${localId}/option-groups`)
        .send({ name: "Extras", maxSelect: 3 })
        .expect(201);
      const base = `/locals/${localId}/option-groups/${group.body.id}/options`;

      const option = await api().post(base).send({ name: "Huevo", priceDelta: 900 }).expect(201);
      await api().patch(`${base}/${option.body.id}`).send({ available: false }).expect(200);
      await api().delete(`${base}/${option.body.id}`).expect(204);
      await api().delete(`${base}/${option.body.id}`).expect(404);
    });
  });

  describe("aislamiento entre locales", () => {
    it("un local no puede ver ni tocar datos de otro", async () => {
      const localA = await createLocal();
      const localB = await createLocal();
      const categoryB = await api()
        .post(`/locals/${localB.id}/categories`)
        .send({ name: "De B" })
        .expect(201);
      const groupB = await api()
        .post(`/locals/${localB.id}/option-groups`)
        .send({ name: "De B", options: [{ name: "Opción de B" }] })
        .expect(201);
      const productB = await api()
        .post(`/locals/${localB.id}/products`)
        .send({ name: "De B", price: 100 })
        .expect(201);

      // Editar o borrar por el otro local: no existe para él.
      await api()
        .patch(`/locals/${localA.id}/categories/${categoryB.body.id}`)
        .send({ name: "x" })
        .expect(404);
      await api().delete(`/locals/${localA.id}/products/${productB.body.id}`).expect(404);
      await api().get(`/locals/${localA.id}/products/${productB.body.id}`).expect(404);
      await api()
        .patch(
          `/locals/${localA.id}/option-groups/${groupB.body.id}/options/${groupB.body.options[0].id}`,
        )
        .send({ name: "x" })
        .expect(404);

      // Referenciar una categoría o un grupo de otro local.
      await api()
        .post(`/locals/${localA.id}/products`)
        .send({ name: "Trampa", price: 1, categoryId: categoryB.body.id })
        .expect(400);
      await api()
        .post(`/locals/${localA.id}/products`)
        .send({ name: "Trampa", price: 1, optionGroupIds: [groupB.body.id] })
        .expect(400);

      // Los listados solo muestran lo propio.
      const list = await api().get(`/locals/${localA.id}/products`).expect(200);
      expect(list.body).toEqual([]);
    });
  });

  describe("carta pública", () => {
    it("muestra solo lo que se puede pedir", async () => {
      const local = await createLocal();
      const base = `/locals/${local.id}`;
      const pizzas = await api().post(`${base}/categories`).send({ name: "Pizzas" }).expect(201);
      await api().post(`${base}/categories`).send({ name: "Vacía" }).expect(201);
      const size = await api()
        .post(`${base}/option-groups`)
        .send({
          name: "Tamaño",
          minSelect: 1,
          options: [{ name: "Chica" }, { name: "Gigante", available: false }],
        })
        .expect(201);

      const categoryId = pizzas.body.id;
      await api()
        .post(`${base}/products`)
        .send({ name: "Muzzarella", price: 9500, categoryId, optionGroupIds: [size.body.id] });
      await api()
        .post(`${base}/products`)
        .send({ name: "Calabresa", price: 12500, categoryId, available: false });
      await api().post(`${base}/products`).send({ name: "Flan", price: 3500, stock: 0 });
      await api().post(`${base}/products`).send({ name: "Agua", price: 1500 });

      const menu = await api().get(`/menu/${local.slug}`).expect(200);
      expect(menu.body.local).toMatchObject({ slug: local.slug, name: local.name });
      expect(menu.body.local.id).toBeUndefined();
      expect(menu.body.categories).toEqual([
        expect.objectContaining({
          name: "Pizzas",
          products: [expect.objectContaining({ name: "Muzzarella" })],
        }),
        expect.objectContaining({
          id: null,
          name: "Otros",
          products: [expect.objectContaining({ name: "Agua" })],
        }),
      ]);
      const [muzza] = menu.body.categories[0].products;
      expect(muzza.optionGroups[0].options.map((o: { name: string }) => o.name)).toEqual(["Chica"]);
    });

    it("responde 404 para un local inactivo o inexistente", async () => {
      const inactive = await createLocal({ active: false });
      await api().get(`/menu/${inactive.slug}`).expect(404);
      await api().get("/menu/no-existe").expect(404);
    });
  });
});
