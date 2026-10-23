import { Body, Controller, Get, HttpCode, Param, Post, Req, UseGuards } from "@nestjs/common";
import { ORDER_STATUSES } from "@dash/core";
import { z } from "zod";
import type { AuthenticatedRequest } from "../auth/session.guard.js";
import { LocalAccessGuard } from "../common/local-access.guard.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { OrdersService } from "./orders.service.js";

const transitionSchema = z.object({
  to: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(500).optional(),
});

@Controller("locals/:localId/orders")
@UseGuards(LocalAccessGuard)
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  board(@Param("localId") localId: string) {
    return this.orders.board(localId);
  }

  @Get(":id")
  get(@Param("localId") localId: string, @Param("id") id: string) {
    return this.orders.get(localId, id);
  }

  @Post(":id/transition")
  @HttpCode(200)
  transition(
    @Param("localId") localId: string,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(transitionSchema)) body: z.infer<typeof transitionSchema>,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.orders.transition(localId, id, body.to, { userId: request.user!.id }, body.note);
  }
}
