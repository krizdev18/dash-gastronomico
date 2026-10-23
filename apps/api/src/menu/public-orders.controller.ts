import { Body, Controller, Get, Param, Post } from "@nestjs/common";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { type PublicOrderInput, publicOrderSchema } from "./public-orders.schemas.js";
import { PublicOrdersService } from "./public-orders.service.js";

/**
 * Rutas públicas (sin login) de la carta online: el cliente confirma su pedido y lo sigue.
 * El pedido entra al tablero del local como "Carta online".
 */
@Controller("menu/:slug/orders")
export class PublicOrdersController {
  constructor(private readonly orders: PublicOrdersService) {}

  @Post()
  create(
    @Param("slug") slug: string,
    @Body(new ZodValidationPipe(publicOrderSchema)) body: PublicOrderInput,
  ) {
    return this.orders.create(slug, body);
  }

  @Get(":code")
  track(@Param("slug") slug: string, @Param("code") code: string) {
    return this.orders.track(slug, code);
  }
}
