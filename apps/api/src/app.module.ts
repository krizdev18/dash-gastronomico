import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { PrismaService } from "./prisma.service.js";

@Module({
  imports: [
    // En local las variables viven en el .env de la raíz del monorepo.
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ["../../.env"] }),
  ],
  controllers: [AppController],
  providers: [AppService, PrismaService],
})
export class AppModule {}
