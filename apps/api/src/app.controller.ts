import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { AppService } from "./app.service.js";
import { PrismaService } from "./prisma.service.js";

@Controller()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  /** Lo usa Railway para decidir si una versión nueva está sana: sin base responde 503. */
  @Get("health")
  async health() {
    try {
      await this.prisma.db.$queryRaw`SELECT 1`;
      return { status: "ok", db: "ok" };
    } catch {
      throw new ServiceUnavailableException({ status: "degraded", db: "error" });
    }
  }
}
