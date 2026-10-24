import { Suspense } from "react";
import { AgentChat } from "@/components/panel/agent-chat";
import { PageHeader } from "@/components/panel/page-header";

export default function AgentePage({ params }: PageProps<"/panel/[localId]/agente">) {
  return (
    <div className="grid gap-8">
      <PageHeader
        eyebrow="Agente"
        title="Probá el agente"
        accent="de WhatsApp."
        description="Escribile como si fueras un cliente. Cuando conectemos el número real, responde igual."
      />
      <Suspense
        fallback={
          <div className="mx-auto h-96 w-full max-w-xl animate-pulse rounded-2xl bg-muted" />
        }
      >
        <Chat params={params} />
      </Suspense>
    </div>
  );
}

async function Chat({ params }: { params: Promise<{ localId: string }> }) {
  const { localId } = await params;
  return <AgentChat localId={localId} />;
}
