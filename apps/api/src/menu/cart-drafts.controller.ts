import { Body, Controller, Param, Post } from "@nestjs/common";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { CartDraftsService } from "./cart-drafts.service.js";
import { type CartDraftInput, cartDraftSchema } from "./public-orders.schemas.js";

/** Ruta pública: la carta guarda el pedido para terminarlo por WhatsApp y recibe el código. */
@Controller("menu/:slug/drafts")
export class CartDraftsController {
  constructor(private readonly drafts: CartDraftsService) {}

  @Post()
  create(
    @Param("slug") slug: string,
    @Body(new ZodValidationPipe(cartDraftSchema)) body: CartDraftInput,
  ) {
    return this.drafts.create(slug, body.items);
  }
}
