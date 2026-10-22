import { Global, Module } from "@nestjs/common";
import { PrismaService } from "./prisma.service.js";

/** Expone PrismaService a todos los módulos sin tener que importarlo en cada uno. */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
