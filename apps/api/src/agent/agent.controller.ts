import { Body, Controller, Delete, Get, HttpCode, Param, Post, UseGuards } from "@nestjs/common";
import { z } from "zod";
import { LocalAccessGuard } from "../common/local-access.guard.js";
import { ZodValidationPipe } from "../common/zod-validation.pipe.js";
import { phoneSchema } from "../orders/order-input.schemas.js";
import { AgentService } from "./agent.service.js";

const messageSchema = z.object({ text: z.string().trim().min(1).max(1000) });
const phonePipe = new ZodValidationPipe(phoneSchema);

/**
 * Simulador del agente para el panel: el local le escribe como si fuera un cliente, sin necesitar
 * todavía la cuenta de WhatsApp Business. Los pedidos que confirme entran a la comanda de verdad.
 */
@Controller("locals/:localId/agent/conversations/:phone")
@UseGuards(LocalAccessGuard)
export class AgentController {
  constructor(private readonly agent: AgentService) {}

  @Get()
  get(@Param("localId") localId: string, @Param("phone", phonePipe) phone: string) {
    return this.agent.conversation(localId, phone);
  }

  @Post("messages")
  @HttpCode(200)
  send(
    @Param("localId") localId: string,
    @Param("phone", phonePipe) phone: string,
    @Body(new ZodValidationPipe(messageSchema)) body: z.infer<typeof messageSchema>,
  ) {
    return this.agent.reply(localId, phone, body.text);
  }

  @Delete()
  @HttpCode(204)
  async reset(@Param("localId") localId: string, @Param("phone", phonePipe) phone: string) {
    await this.agent.reset(localId, phone);
  }
}
