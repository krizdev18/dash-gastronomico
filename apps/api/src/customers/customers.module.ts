import { Module } from "@nestjs/common";
import { LocalAccessGuard } from "../common/local-access.guard.js";
import { CustomersController } from "./customers.controller.js";
import { CustomersService } from "./customers.service.js";

/** Clientes del local. Por ahora, la búsqueda para cargar pedidos desde el panel. */
@Module({
  controllers: [CustomersController],
  providers: [CustomersService, LocalAccessGuard],
})
export class CustomersModule {}
