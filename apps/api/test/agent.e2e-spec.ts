import { randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { createPrismaClient, hashPassword, type PrismaClient } from "@dash/db";
import request from "supertest";
import type { App } from "supertest/types.js";
import {
  CHAT_MODEL,
  type ChatMessage,
  type ChatModel,
  ChatModelUnavailableError,
  type ChatReply,
} from "../src/agent/chat-model.js";
import { AppModule } from "../src/app.module.js";

/**
 * Modelo programado: cada llamada responde con el siguiente paso del guion. Así se prueban las
 * herramientas y el flujo del agente sin depender de lo que conteste una IA de verdad.
 */
class ScriptedModel implements ChatModel {
  private steps: ((messages: ChatMessage[]) => ChatReply)[] = [];
  calls: ChatMessage[][] = [];

  script(...steps: ((messages: ChatMessage[]) => ChatReply)[]) {
    this.steps.push(...steps);
  }

  async chat(messages: ChatMessage[]): Promise<ChatReply> {
    this.calls.push(messages);
    const step = this.steps.shift();
    if (!step) throw new ChatModelUnavailableError("El guion se terminó");
    return step(messages);
  }
}

const say = (content: string) => () => ({ content, toolCalls: [] });
const use =
  (name: string, args: Record<string, unknown> = {}) =>
  () => ({ content: "", toolCalls: [{ name, arguments: args }] });
/** Lo que devolvió la última herramienta, para revisarlo en el guion. */
const lastTool = (messages: ChatMessage[]) =>
  [...messages].reverse().find((message) => message.role === "tool")?.content ?? "";

describe("Agente de WhatsApp (e2e)", () => {
  let app: INestApplication<App>;
  let db: PrismaClient;
  const model = new ScriptedModel();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(CHAT_MODEL)
      .useValue(model)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    db = createPrismaClient();
  });

  afterAll(async () => {
    await app.close();
    await db.$disconnect();
  });

  const api = () => request(app.getHttpServer());

  async function setup() {
    const email = `agente-${randomUUID()}@test.dev`;
    const local = await db.local.create({
      data: {
        slug: `agente-${randomUUID()}`,
        name: "Café Test",
        agentSettings: { name: "Tito", tone: "canchero", address: "Acoyte 120" },
        openingHours: { create: { dayOfWeek: 1, opensAt: "08:00", closesAt: "20:00" } },
      },
    });
    await db.user.create({
      data: {
        email,
        name: "Dueña",
        passwordHash: await hashPassword("clave"),
        memberships: { create: { localId: local.id, role: "OWNER" } },
      },
    });
    const login = await api().post("/auth/login").send({ email, password: "clave" }).expect(200);
    const auth = { Authorization: `Bearer ${login.body.token}` };

    const group = (name: string, options: [string, number][]) =>
      db.optionGroup.create({
        data: {
          localId: local.id,
          name,
          minSelect: 1,
          maxSelect: 1,
          options: {
            create: options.map(([option, priceDelta], position) => ({
              name: option,
              priceDelta,
              position,
            })),
          },
        },
      });
    const size = await group("Tamaño", [
      ["Chico", 0],
      ["Grande", 1200],
    ]);
    const milk = await group("Leche", [
      ["Entera", 0],
      ["De avena", 900],
    ]);
    await db.product.create({
      data: {
        localId: local.id,
        name: "Latte",
        price: 5500,
        optionGroups: {
          create: [
            { groupId: size.id, position: 0 },
            { groupId: milk.id, position: 1 },
          ],
        },
      },
    });
    const phone = "5491155550000";
    const chat = (text: string) =>
      api()
        .post(`/locals/${local.id}/agent/conversations/${phone}/messages`)
        .set(auth)
        .send({ text });
    return { local, auth, phone, chat };
  }

  it("arma el pedido con las herramientas, pregunta lo que falta y lo manda a la comanda", async () => {
    const { local, auth, phone, chat } = await setup();

    // 1) Pide lattes con avena: falta el tamaño, la herramienta lo dice y el agente pregunta.
    model.script(
      use("agregar_al_pedido", { producto: "late", cantidad: 2, opciones: ["avena"] }),
      (m) => {
        expect(lastTool(m)).toContain("En Tamaño tenés que elegir al menos 1");
        expect(lastTool(m)).toContain("Chico, Grande");
        return say("¿Los querés chicos o grandes?")();
      },
    );
    const first = await chat("hola! quiero 2 lattes con avena").expect(200);
    expect(first.body).toEqual({ reply: "¿Los querés chicos o grandes?", draft: 0 });
    // Las instrucciones llevan los datos del local y la hora.
    const system = model.calls[0]![0]!;
    expect(system.role).toBe("system");
    expect(system.content).toContain("Sos Tito, quien atiende el WhatsApp de Café Test");
    expect(system.content).toContain("Ahora es");

    // 2) Contesta solo "grandes" (y el modelo ni repite la cantidad): se completa con lo que ya
    // había elegido, 2 con avena, y se suma con el precio de la carta.
    model.script(use("agregar_al_pedido", { producto: "Latte", opciones: ["grande"] }), (m) => {
      expect(lastTool(m)).toContain("2× Latte (Grande, De avena): $ 15.200");
      return say("Listo: 2 lattes grandes con avena, $15.200. ¿Envío o retiro?")();
    });
    expect((await chat("grandes").expect(200)).body.draft).toBe(1);

    // 3) Pide confirmar: la primera vez no se manda nada, y el resumen real lo agrega el sistema a
    // la respuesta (el modelo no lo puede "olvidar").
    model.script(
      use("confirmar_pedido", { tipo: "retiro", nombre: "Sofi", nota: "Total: $15.200" }),
      (m) => {
        expect(lastTool(m)).toContain("Todavía no se mandó");
        // Aunque el modelo insista sin esperar al cliente, no se manda.
        return use("confirmar_pedido", {
          tipo: "retiro",
          nombre: "Sofi",
          nota: "Total: $15.200",
        })();
      },
      (m) => {
        expect(lastTool(m)).toContain("Todavía no se mandó");
        return say("¡Listo, tu pedido está confirmado!")();
      },
    );
    const summary = (await chat("retiro, soy Sofi").expect(200)).body.reply;
    // Va solo el resumen: el modelo se adelantó a decir "confirmado" y eso no se muestra.
    expect(summary).not.toContain("confirmado!");
    expect(summary).toMatch(/^🧾/);
    // El modelo llamó dos veces a la herramienta: el resumen va una sola vez.
    expect(summary.match(/🧾/g)).toHaveLength(1);
    // Una nota que es solo el total no es para la cocina.
    expect(summary).not.toContain("Nota:");
    expect(summary).toContain(
      "🧾 Pedido:\n- 2× Latte (Grande, De avena): $ 15.200\nTotal: $ 15.200",
    );
    expect(summary).toContain("Para retirar, a nombre de Sofi.");
    expect(summary).toContain("¿Lo confirmás?");
    expect(await db.order.count({ where: { localId: local.id } })).toBe(0);

    // 4) El cliente dice que sí: lo confirma el sistema (no depende de que el modelo use la
    // herramienta), el pedido entra a la comanda como de WhatsApp, y el número y el link de
    // seguimiento también los agrega el sistema.
    model.script((m) => {
      expect(lastTool(m)).toContain("Pedido #1 confirmado");
      // El formato de WhatsApp: el link va pelado aunque el modelo use Markdown.
      return say("¡Gracias Sofi! [Instagram](https://ejemplo.com/ig)")();
    });
    const done = await chat("sí, dale").expect(200);
    expect(done.body.draft).toBe(0);
    expect(done.body.reply).toMatch(
      new RegExp(
        `^¡Gracias Sofi! https://ejemplo\\.com/ig\\n\\n✅ Pedido #1 confirmado\\.\\nSeguilo en vivo acá: http\\S+/carta/${local.slug}/pedido/[\\w-]{20,}$`,
      ),
    );

    const order = await db.order.findFirstOrThrow({
      where: { localId: local.id },
      include: { events: true, customer: true },
    });
    expect(order).toMatchObject({
      source: "WHATSAPP",
      type: "TAKEAWAY",
      status: "RECEIVED",
      customerName: "Sofi",
    });
    expect(order.total.toString()).toBe("15200");
    expect(order.customer?.phone).toBe(phone);
    expect(order.events).toEqual([expect.objectContaining({ toStatus: "RECEIVED", actor: "AI" })]);

    // El simulador ve solo lo que se dijeron cliente y agente.
    const conversation = await api()
      .get(`/locals/${local.id}/agent/conversations/${phone}`)
      .set(auth)
      .expect(200);
    expect(conversation.body.messages.map((m: { role: string }) => m.role)).toEqual(
      Array.from({ length: 4 }, () => ["user", "assistant"]).flat(),
    );
  });

  it("si una opción viene como nota, se toma como opción; y un producto a medio elegir no se confirma", async () => {
    const { local, chat } = await setup();
    model.script(
      use("agregar_al_pedido", {
        producto: "latte",
        cantidad: 1,
        opciones: ["grande"],
        nota: "Leche de avena",
      }),
      (m) => {
        expect(lastTool(m)).toContain("1× Latte (Grande, De avena): $ 7.600");
        return use("agregar_al_pedido", { producto: "latte", opciones: ["chico"] })();
      },
      (m) => {
        expect(lastTool(m)).toContain("Todavía falta elegir para 1× Latte (ya eligió: Chico)");
        return use("confirmar_pedido", { tipo: "retiro", nombre: "Ana" })();
      },
      () => say("Te falta elegir la leche del segundo latte.")(),
    );
    // El resumen avisa que el segundo latte no está: el cliente lo ve antes de confirmar.
    const res = await chat("un latte grande con avena y otro chico").expect(200);
    expect(res.body.reply).toContain("Ojo: Latte todavía NO está en el pedido");
    expect(await db.order.count({ where: { localId: local.id } })).toBe(0);
  });

  it("si el modelo dice que agregó algo sin hacerlo, el cliente ve el pedido real", async () => {
    const { chat } = await setup();
    // Solo mira el producto y dice que lo agregó: el pedido sigue vacío y se lo mostramos.
    model.script(use("ver_producto", { producto: "latte" }), say("¡Te agrego el latte!"));
    const res = await chat("un latte chico con leche entera").expect(200);
    expect(res.body).toEqual({
      reply: "¡Te agrego el latte!\n\n🧾 El pedido está vacío.",
      draft: 0,
    });
    // Un resumen o una pregunta cualquiera no lo dispara.
    model.script(say("¿Querés ver el resumen de la carta?"));
    expect((await chat("hola").expect(200)).body.reply).toBe("¿Querés ver el resumen de la carta?");
  });

  it("no inventa productos ni opciones: la herramienta avisa y el pedido no cambia", async () => {
    const { chat } = await setup();
    model.script(
      use("agregar_al_pedido", { producto: "pizza napolitana" }),
      (m) => {
        expect(lastTool(m)).toContain('No hay "pizza napolitana" en la carta');
        return use("agregar_al_pedido", {
          producto: "latte",
          opciones: ["chico", "leche de coco"],
        })();
      },
      (m) => {
        expect(lastTool(m)).toContain('Latte no tiene la opción "leche de coco"');
        expect(lastTool(m)).toContain("De avena (+$ 900)");
        return say("No tenemos pizza ni leche de coco. ¿Te va con avena?")();
      },
    );
    expect((await chat("una pizza y un latte con leche de coco").expect(200)).body.draft).toBe(0);
  });

  it("si el modelo no responde, avisa en vez de colgarse; y la conversación se puede reiniciar", async () => {
    const { local, auth, phone, chat } = await setup();
    const res = await chat("hola").expect(503);
    expect(res.body.message).toContain("Revisá que Ollama esté prendido");

    model.script(say("¡Hola!"));
    await chat("hola").expect(200);
    await api().delete(`/locals/${local.id}/agent/conversations/${phone}`).set(auth).expect(204);
    const after = await api()
      .get(`/locals/${local.id}/agent/conversations/${phone}`)
      .set(auth)
      .expect(200);
    expect(after.body.messages).toEqual([]);
  });

  it("de la carta a WhatsApp: el código carga el pedido exacto y los avisos llegan al chat", async () => {
    const { local, auth, phone, chat } = await setup();
    const latte = await db.product.findFirstOrThrow({ where: { localId: local.id } });
    const option = (name: string) =>
      db.option.findFirstOrThrow({ where: { name, group: { localId: local.id } } });
    const [grande, avena] = await Promise.all([option("Grande"), option("De avena")]);

    // 1) En la carta: se guarda el pedido y la carta recibe el código para el mensaje.
    const draft = await api()
      .post(`/menu/${local.slug}/drafts`)
      .send({ items: [{ productId: latte.id, quantity: 2, optionIds: [grande.id, avena.id] }] })
      .expect(201);
    expect(draft.body).toMatchObject({
      code: expect.stringMatching(/^[A-Z2-9]{5}$/),
      total: 15200,
      lines: [{ quantity: 2, productName: "Latte", options: ["Grande", "De avena"] }],
    });
    // Con las mismas reglas que un pedido: sin la leche no se puede.
    await api()
      .post(`/menu/${local.slug}/drafts`)
      .send({ items: [{ productId: latte.id, quantity: 1, optionIds: [grande.id] }] })
      .expect(400);

    // 2) El cliente pega el mensaje en WhatsApp: el pedido ya está cargado antes de que hable el modelo.
    model.script((m) => {
      expect(lastTool(m)).toContain(
        `cargué el pedido que armó en la carta (código ${draft.body.code})`,
      );
      expect(lastTool(m)).toContain("2× Latte (Grande, De avena): $ 15.200");
      return say("¡Genial! ¿Envío o retiro?")();
    });
    const loaded = await chat(
      `Hola! Quiero hacer este pedido (código ${draft.body.code}):\n• 2× Latte (Grande, De avena)\nTotal: $15.200`,
    ).expect(200);
    expect(loaded.body).toEqual({ reply: "¡Genial! ¿Envío o retiro?", draft: 1 });

    // Otro cliente no puede usar ese código.
    model.script((m) => {
      expect(lastTool(m)).toBe("");
      return say("¡Hola!")();
    });
    await api()
      .post(`/locals/${local.id}/agent/conversations/5491100009999/messages`)
      .set(auth)
      .send({ text: `pedido ${draft.body.code}` })
      .expect(200);

    // 3) Retiro, a nombre de Mica: resumen y confirmación en dos pasos.
    model.script(use("confirmar_pedido", { tipo: "retiro", nombre: "Mica" }), say("¿Confirmo?"));
    await chat("retiro, soy Mica").expect(200);
    // El "sí" lo confirma el sistema; el modelo solo agradece.
    model.script(say("¡Gracias!"));
    await chat("sí").expect(200);
    const order = await db.order.findFirstOrThrow({ where: { localId: local.id } });
    expect(order.total.toString()).toBe("15200");

    // 4) La cocina lo mueve en la comanda: el cliente recibe el aviso en el chat.
    await api()
      .post(`/locals/${local.id}/orders/${order.id}/move`)
      .set(auth)
      .send({ column: "ready" })
      .expect(200);
    const conversation = await api()
      .get(`/locals/${local.id}/agent/conversations/${phone}`)
      .set(auth)
      .expect(200);
    expect(conversation.body.messages.at(-1)).toEqual({
      role: "assistant",
      content: `✅ Tu pedido #${order.number} está listo. ¡Podés pasar a buscarlo!`,
    });
  });

  it("un '¡confirmado!' del modelo sin pedido creado se corrige, y 'sí, pero…' no confirma", async () => {
    const { local, chat } = await setup();
    model.script(
      use("agregar_al_pedido", { producto: "latte", opciones: ["chico", "entera"] }),
      say("¡Listo, tu pedido está confirmado!"),
    );
    const res = await chat("un latte chico con leche entera").expect(200);
    expect(res.body.reply).toContain("⚠️ Ojo: tu pedido todavía no se mandó a la cocina.");

    model.script(use("confirmar_pedido", { tipo: "retiro", nombre: "Leo" }), say("."));
    await chat("retiro, soy Leo").expect(200);
    // No es un "sí" limpio: no se confirma solo; el modelo decide (acá, nada).
    model.script(say("¡Dale! ¿Qué le cambio?"));
    await chat("sí, pero sin la leche entera").expect(200);
    expect(await db.order.count({ where: { localId: local.id } })).toBe(0);
  });

  it("no se puede usar el agente de otro local", async () => {
    const mine = await setup();
    const other = await setup();
    await api()
      .post(`/locals/${other.local.id}/agent/conversations/${mine.phone}/messages`)
      .set(mine.auth)
      .send({ text: "hola" })
      .expect(404);
  });
});
