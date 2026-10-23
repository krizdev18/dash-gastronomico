import { Module } from "@nestjs/common";
import { LocalAccessGuard } from "../common/local-access.guard.js";
import { LocalsController } from "./locals.controller.js";

@Module({
  controllers: [LocalsController],
  providers: [LocalAccessGuard],
})
export class LocalsModule {}
