"use client";

import { RotateCcw, SendHorizontal } from "lucide-react";
import { type FormEvent, Fragment, useEffect, useId, useRef, useState, useTransition } from "react";
import { type AgentMessage, agentConversation, agentReset, agentSend } from "@/app/panel/actions";
import { cn } from "@/lib/utils";

const TEST_PHONE = "5491100000001";

/** Los links del agente (carta, seguimiento) se pueden tocar, como en WhatsApp. */
function Linkified({ text }: { text: string }) {
  return text.split(/(https?:\/\/\S+)/g).map((part, i) =>
    /^https?:\/\//.test(part) ? (
      <a key={i} href={part} target="_blank" rel="noreferrer" className="break-all underline">
        {part}
      </a>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

/**
 * Simulador del agente: el local le escribe como si fuera un cliente por WhatsApp. Sirve para
 * probar antes de conectar el número real. Los pedidos que confirma entran a la comanda.
 */
export function AgentChat({ localId }: { localId: string }) {
  const id = useId();
  const [phone, setPhone] = useState(TEST_PHONE);
  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const bottom = useRef<HTMLDivElement>(null);

  // Al cambiar de teléfono se carga la conversación guardada con ese cliente de prueba.
  useEffect(() => {
    let cancelled = false;
    agentConversation(localId, phone).then((saved) => {
      if (!cancelled) setMessages(saved);
    });
    return () => {
      cancelled = true;
    };
  }, [localId, phone]);

  // Los avisos de estado ("tu pedido está listo") llegan cuando la cocina mueve la comanda: se
  // revisa cada pocos segundos, mientras no se esté esperando una respuesta.
  useEffect(() => {
    if (pending) return;
    const timer = setInterval(async () => {
      const saved = await agentConversation(localId, phone);
      setMessages((current) => (saved.length > current.length ? saved : current));
    }, 4000);
    return () => clearInterval(timer);
  }, [localId, phone, pending]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [messages, pending]);

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = text.trim();
    if (!message || pending) return;
    setText("");
    setError(null);
    setMessages((current) => [...current, { role: "user", content: message }]);
    startTransition(async () => {
      const result = await agentSend(localId, phone, message);
      if (result.ok) {
        setMessages((current) => [...current, { role: "assistant", content: result.reply }]);
      } else {
        setError(result.error);
      }
    });
  }

  function reset() {
    startTransition(async () => {
      await agentReset(localId, phone);
      setMessages([]);
      setError(null);
    });
  }

  return (
    <div className="mx-auto grid w-full max-w-xl gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <label htmlFor={`${id}-phone`} className="text-sm font-semibold">
            Teléfono del cliente de prueba
          </label>
          <input
            id={`${id}-phone`}
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            inputMode="tel"
            className="mt-1 block h-9 w-48 rounded-lg border bg-card px-3 text-sm tabular-nums outline-none focus:border-primary"
          />
        </div>
        <button
          type="button"
          onClick={reset}
          disabled={pending}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border bg-card px-3 text-sm font-medium hover:bg-muted disabled:opacity-50"
        >
          <RotateCcw aria-hidden className="size-4" />
          Empezar de nuevo
        </button>
      </div>

      <section
        aria-label="Conversación"
        className="flex h-[60vh] min-h-96 flex-col overflow-hidden rounded-2xl border bg-[#efeae2] dark:bg-[#0b141a]"
      >
        <div className="flex-1 overflow-y-auto p-4">
          {messages.length === 0 && !pending && (
            <p className="mx-auto mt-10 max-w-xs rounded-lg bg-card/90 px-4 py-3 text-center text-sm text-muted-foreground">
              Escribile como si fueras un cliente. Por ejemplo: “hola, quiero 2 lattes grandes con
              avena para retirar”.
            </p>
          )}
          <ol className="grid gap-2">
            {messages.map((message, i) => (
              <li
                key={i}
                className={cn(
                  "max-w-[85%] rounded-xl px-3 py-2 text-sm whitespace-pre-wrap shadow-sm",
                  message.role === "user"
                    ? "justify-self-end rounded-tr-sm bg-[#d9fdd3] text-[#111b21] dark:bg-[#005c4b] dark:text-[#e9edef]"
                    : "justify-self-start rounded-tl-sm bg-white text-[#111b21] dark:bg-[#202c33] dark:text-[#e9edef]",
                )}
              >
                <span className="sr-only">
                  {message.role === "user" ? "Cliente: " : "Agente: "}
                </span>
                <Linkified text={message.content} />
              </li>
            ))}
            {pending && (
              <li
                role="status"
                className="justify-self-start rounded-xl rounded-tl-sm bg-white px-3 py-2 text-sm text-[#667781] italic shadow-sm dark:bg-[#202c33] dark:text-[#8696a0]"
              >
                escribiendo…
              </li>
            )}
          </ol>
          <div ref={bottom} />
        </div>

        {error && (
          <p role="alert" className="border-t bg-destructive/10 px-4 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <form onSubmit={send} className="flex gap-2 border-t bg-[#f0f2f5] p-3 dark:bg-[#202c33]">
          <label htmlFor={`${id}-text`} className="sr-only">
            Mensaje
          </label>
          <input
            id={`${id}-text`}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Escribí un mensaje"
            autoComplete="off"
            className="h-11 flex-1 rounded-full border-0 bg-white px-4 text-sm text-[#111b21] outline-none dark:bg-[#2a3942] dark:text-[#e9edef]"
          />
          <button
            type="submit"
            aria-label="Enviar"
            disabled={pending || !text.trim()}
            className="grid size-11 place-items-center rounded-full bg-[#00a884] text-white disabled:opacity-50"
          >
            <SendHorizontal className="size-5" />
          </button>
        </form>
      </section>
      <p className="text-center text-xs text-muted-foreground">
        Las respuestas las da el modelo de IA de tu compu (Ollama). Los pedidos que confirme entran
        a la comanda como de WhatsApp.
      </p>
    </div>
  );
}
