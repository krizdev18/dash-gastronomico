import { Module } from "@nestjs/common";
import { LocalAccessGuard } from "../common/local-access.guard.js";
import { CategoriesController } from "./categories.controller.js";
import { CategoriesService } from "./categories.service.js";
import { OptionGroupsController } from "./option-groups.controller.js";
import { OptionGroupsService } from "./option-groups.service.js";
import { ProductsController } from "./products.controller.js";
import { ProductsService } from "./products.service.js";
import { PublicMenuController } from "./public-menu.controller.js";
import { PublicMenuService } from "./public-menu.service.js";
import { PublicOrdersController } from "./public-orders.controller.js";
import { PublicOrdersService } from "./public-orders.service.js";

/** Carta del local: administración (por local), lectura pública por slug y pedidos desde la carta. */
@Module({
  controllers: [
    CategoriesController,
    ProductsController,
    OptionGroupsController,
    PublicMenuController,
    PublicOrdersController,
  ],
  providers: [
    CategoriesService,
    ProductsService,
    OptionGroupsService,
    PublicMenuService,
    PublicOrdersService,
    LocalAccessGuard,
  ],
})
export class MenuModule {}
