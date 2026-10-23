import { Module } from "@nestjs/common";
import { LocalAccessGuard } from "../common/local-access.guard.js";
import { OrdersController } from "./orders.controller.js";
import { OrdersService } from "./orders.service.js";

/** Pedidos del local: tablero y cambios de estado (las reglas viven en @dash/core). */
@Module({
  controllers: [OrdersController],
  providers: [OrdersService, LocalAccessGuard],
})
export class OrdersModule {}
