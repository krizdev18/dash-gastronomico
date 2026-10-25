import { Module } from "@nestjs/common";
import { LocalAccessGuard } from "../common/local-access.guard.js";
import { TablesModule } from "../tables/tables.module.js";
import { OrderCreationService } from "./order-creation.service.js";
import { OrderNotifierService } from "./order-notifier.service.js";
import { OrdersController } from "./orders.controller.js";
import { OrdersService } from "./orders.service.js";

/**
 * Pedidos del local: tablero, cambios de estado y pedidos cargados desde el panel (las reglas viven
 * en @dash/core). La creación se comparte con la carta online. Los pedidos de mesa avisan al salón.
 */
@Module({
  imports: [TablesModule],
  controllers: [OrdersController],
  providers: [OrdersService, OrderCreationService, OrderNotifierService, LocalAccessGuard],
  exports: [OrderCreationService],
})
export class OrdersModule {}
