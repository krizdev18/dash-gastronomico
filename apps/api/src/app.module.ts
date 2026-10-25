import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER } from "@nestjs/core";
import { AppController } from "./app.controller.js";
import { AppService } from "./app.service.js";
import { AgentModule } from "./agent/agent.module.js";
import { AuthModule } from "./auth/auth.module.js";
import { CustomersModule } from "./customers/customers.module.js";
import { PrismaExceptionFilter } from "./common/prisma-exception.filter.js";
import { LocalsModule } from "./locals/locals.module.js";
import { MenuModule } from "./menu/menu.module.js";
import { OrdersModule } from "./orders/orders.module.js";
import { PrismaModule } from "./prisma.module.js";
import { TablesModule } from "./tables/tables.module.js";

@Module({
  imports: [
    // En local las variables viven en el .env de la raíz del monorepo.
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ["../../.env"] }),
    PrismaModule,
    AuthModule,
    LocalsModule,
    MenuModule,
    OrdersModule,
    TablesModule,
    CustomersModule,
    AgentModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_FILTER, useClass: PrismaExceptionFilter }],
})
export class AppModule {}
