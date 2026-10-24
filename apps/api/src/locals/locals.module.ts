import { Module } from "@nestjs/common";
import { LocalAccessGuard } from "../common/local-access.guard.js";
import { LocalLogoController, LocalsController } from "./locals.controller.js";
import { LocalsService } from "./locals.service.js";

/** Locales: alta (registro abierto), ajustes, horarios y logo. */
@Module({
  controllers: [LocalsController, LocalLogoController],
  providers: [LocalsService, LocalAccessGuard],
})
export class LocalsModule {}
