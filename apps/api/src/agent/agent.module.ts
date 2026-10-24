import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { LocalAccessGuard } from "../common/local-access.guard.js";
import { MenuModule } from "../menu/menu.module.js";
import { OrdersModule } from "../orders/orders.module.js";
import { AgentController } from "./agent.controller.js";
import { AgentService } from "./agent.service.js";
import { CHAT_MODEL } from "./chat-model.js";
import { OllamaModel } from "./ollama.model.js";

/**
 * El agente de WhatsApp. El modelo se elige por variables de entorno (AI_PROVIDER); hoy solo
 * Ollama. Para sumar otro proveedor, alcanza con otra clase que implemente ChatModel.
 */
@Module({
  imports: [OrdersModule, MenuModule],
  controllers: [AgentController],
  providers: [
    AgentService,
    LocalAccessGuard,
    {
      provide: CHAT_MODEL,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const provider = config.get<string>("AI_PROVIDER") ?? "ollama";
        if (provider !== "ollama") throw new Error(`AI_PROVIDER desconocido: ${provider}`);
        return new OllamaModel(
          config.get<string>("OLLAMA_URL") ?? "http://localhost:11434",
          config.get<string>("OLLAMA_MODEL") ?? "qwen3:8b",
          config.get<string>("OLLAMA_THINK") === "true",
          // Con clave, Ollama en la nube (OLLAMA_URL=https://ollama.com); sin clave, el local.
          config.get<string>("OLLAMA_API_KEY") || undefined,
        );
      },
    },
  ],
})
export class AgentModule {}
