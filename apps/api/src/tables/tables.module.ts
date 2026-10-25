import { Module } from "@nestjs/common";
import { LocalAccessGuard } from "../common/local-access.guard.js";
import { TablesController } from "./tables.controller.js";
import { TablesService } from "./tables.service.js";

/** El salón: sectores, mesas y sus ocupaciones. Los pedidos de mesa le avisan cómo van. */
@Module({
  controllers: [TablesController],
  providers: [TablesService, LocalAccessGuard],
  exports: [TablesService],
})
export class TablesModule {}
