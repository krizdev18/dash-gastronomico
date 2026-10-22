import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { createPrismaClient, type PrismaClient } from "@dash/db";

@Injectable()
export class PrismaService implements OnModuleDestroy {
  private client?: PrismaClient;

  get db(): PrismaClient {
    this.client ??= createPrismaClient();
    return this.client;
  }

  async onModuleDestroy() {
    await this.client?.$disconnect();
  }
}
