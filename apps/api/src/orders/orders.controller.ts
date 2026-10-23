import { Body, Controller, Get, HttpCode, Param, Post, Req, UseGuards } from "@nestjs/common";
import { BOARD_COLUMNS, ORDER_STATUSES } from "@dash/core";
import { z } from "zod";
import type { AuthenticatedRequest } from "../auth/session.guard.js";
import { LocalAccessGuard } from "../common/local-access.guard.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { OrdersService } from "./orders.service.js";

const transitionSchema = z.object({
  to: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(500).optional(),
});

const moveSchema = z.object({ column: z.enum(BOARD_COLUMNS) });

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

  /** Arrastrar en el tablero: lleva el pedido a una columna, con todos los pasos que haga falta. */
  @Post(":id/move")
  @HttpCode(200)
  move(
    @Param("localId") localId: string,
    @Param("id") id: string,
    @Body(new ZodValidationPipe(moveSchema)) body: z.infer<typeof moveSchema>,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.orders.move(localId, id, body.column, { userId: request.user!.id });
  }
}
