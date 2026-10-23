import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import request from "supertest";
import { App } from "supertest/types.js";
import { AppModule } from "./../src/app.module.js";
import { PrismaService } from "./../src/prisma.service.js";

describe("AppController (e2e)", () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it("/ (GET)", () => {
    return request(app.getHttpServer()).get("/").expect(200).expect("Hello World!");
  });

  it("/health responde 200 con la base conectada", () => {
    return request(app.getHttpServer())
      .get("/health")
      .expect(200)
      .expect({ status: "ok", db: "ok" });
  });

  afterEach(async () => {
    await app.close();
  });
});

describe("/health sin base", () => {
  it("responde 503 para que la plataforma no le pase tráfico", async () => {
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ db: { $queryRaw: () => Promise.reject(new Error("sin conexión")) } })
      .compile();
    const app = moduleFixture.createNestApplication();
    await app.init();
    await request(app.getHttpServer()).get("/health").expect(503);
    await app.close();
  });
});
