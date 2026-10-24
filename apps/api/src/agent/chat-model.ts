// El modelo de lenguaje, detrás de una interfaz: hoy Ollama (corre en una máquina propia, gratis),
// mañana otro proveedor sin tocar el agente. Los tests usan uno programado.

export type ToolCall = { name: string; arguments: Record<string, unknown> };

export type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string; toolCalls?: ToolCall[] }
  | { role: "tool"; toolName: string; content: string };

/** Una herramienta que el modelo puede pedir usar, con sus parámetros en JSON Schema. */
export type ToolDefinition = {
  name: string;
  description: string;
  parameters: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
};

export type ChatReply = { content: string; toolCalls: ToolCall[] };

export interface ChatModel {
  chat(messages: ChatMessage[], tools: ToolDefinition[]): Promise<ChatReply>;
}

/** Token de inyección: el módulo decide qué modelo usar según las variables de entorno. */
export const CHAT_MODEL = Symbol("CHAT_MODEL");

/** El modelo no respondió (apagado, sin red, demasiado lento). */
export class ChatModelUnavailableError extends Error {}
