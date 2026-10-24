import { Logger } from "@nestjs/common";
import {
  type ChatMessage,
  type ChatModel,
  ChatModelUnavailableError,
  type ChatReply,
  type ToolDefinition,
} from "./chat-model.js";

type HttpResponse = {
  ok: boolean;
  status: number;
  text(): Promise<string>;
  json(): Promise<unknown>;
};

type OllamaMessage = {
  role: string;
  content: string;
  tool_calls?: { function: { name: string; arguments: Record<string, unknown> } }[];
  tool_name?: string;
};

/**
 * Modelo servido por Ollama (https://ollama.com) con su API nativa /api/chat, que soporta
 * herramientas. Puede ser el Ollama de una máquina propia (en desarrollo, la PC con la placa de video)
 * o Ollama en la nube (https://ollama.com, con clave): la API es la misma.
 */
export class OllamaModel implements ChatModel {
  constructor(
    private readonly baseUrl: string,
    private readonly model: string,
    /** Con razonamiento previo responde mejor pero más lento. */
    private readonly think = false,
    /** Solo para Ollama en la nube. */
    private readonly apiKey?: string,
    private readonly timeoutMs = 120_000,
  ) {}

  async chat(messages: ChatMessage[], tools: ToolDefinition[]): Promise<ChatReply> {
    const reply = await this.request(messages, tools, this.think);
    // Qwen3 razonando a veces decide usar una herramienta y termina sin llamarla ni decir nada.
    // Se repite una vez sin razonar, que en ese caso responde bien.
    if (this.think && !reply.content && reply.toolCalls.length === 0) {
      return this.request(messages, tools, false);
    }
    return reply;
  }

  private async request(
    messages: ChatMessage[],
    tools: ToolDefinition[],
    think: boolean,
  ): Promise<ChatReply> {
    // En el build de Vercel el tipo global `Response` queda vacío (sin ok, status, json…): se usa
    // un tipo mínimo propio con lo que hace falta.
    const res: HttpResponse = await fetch(`${this.baseUrl}/api/chat`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(this.apiKey ? { authorization: `Bearer ${this.apiKey}` } : {}),
      },
      signal: AbortSignal.timeout(this.timeoutMs),
      body: JSON.stringify({
        model: this.model,
        stream: false,
        think,
        // Bajo: queremos que siga las instrucciones, no creatividad.
        options: { temperature: 0.3, num_ctx: 8192 },
        messages: messages.map(toOllama),
        tools: tools.map((tool) => ({ type: "function", function: tool })),
      }),
    }).then(
      (response) => response as unknown as HttpResponse,
      (error: unknown) => {
        throw new ChatModelUnavailableError(
          `Ollama no responde en ${this.baseUrl}: ${String(error)}`,
        );
      },
    );
    if (!res.ok) {
      throw new ChatModelUnavailableError(`Ollama respondió ${res.status}: ${await res.text()}`);
    }
    const { message, done_reason } = (await res.json()) as {
      message: OllamaMessage & { thinking?: string };
      done_reason?: string;
    };
    const reply = {
      // Algunos modelos dejan su razonamiento entre <think>…</think>: no es para el cliente.
      content: message.content.replace(/<think>[\s\S]*?<\/think>/g, "").trim(),
      toolCalls: (message.tool_calls ?? []).map((call) => ({
        name: call.function.name,
        arguments: call.function.arguments ?? {},
      })),
    };
    if (!reply.content && reply.toolCalls.length === 0) {
      this.logger.warn(
        `Respuesta vacía de ${this.model} (think=${think}, done_reason=${done_reason}, razonamiento: ${JSON.stringify(message.thinking?.slice(-200) ?? "")})`,
      );
    }
    return reply;
  }

  private readonly logger = new Logger(OllamaModel.name);
}

function toOllama(message: ChatMessage): OllamaMessage {
  switch (message.role) {
    case "assistant":
      return {
        role: "assistant",
        content: message.content,
        tool_calls: message.toolCalls?.map((call) => ({
          function: { name: call.name, arguments: call.arguments },
        })),
      };
    case "tool":
      return { role: "tool", content: message.content, tool_name: message.toolName };
    default:
      return { role: message.role, content: message.content };
  }
}
