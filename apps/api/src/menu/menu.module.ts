import { Module } from "@nestjs/common";
import { LocalAccessGuard } from "../common/local-access.guard.js";
import { OrdersModule } from "../orders/orders.module.js";
import { CartDraftsController } from "./cart-drafts.controller.js";
import { CartDraftsService } from "./cart-drafts.service.js";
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
  imports: [OrdersModule],
  exports: [CartDraftsService],
  controllers: [
    CategoriesController,
    ProductsController,
    OptionGroupsController,
    PublicMenuController,
    PublicOrdersController,
    CartDraftsController,
  ],
  providers: [
    CategoriesService,
    ProductsService,
    OptionGroupsService,
    PublicMenuService,
    PublicOrdersService,
    CartDraftsService,
    LocalAccessGuard,
  ],
})
export class MenuModule {}
