import { Controller, Get, Param } from "@nestjs/common";
import { PublicMenuService } from "./public-menu.service.js";

/** Ruta pública (sin login): la carta que ve el cliente en /carta/<slug>. */
@Controller("menu")
export class PublicMenuController {
  constructor(private readonly publicMenu: PublicMenuService) {}

  @Get(":slug")
  get(@Param("slug") slug: string) {
    return this.publicMenu.getBySlug(slug);
  }
}
