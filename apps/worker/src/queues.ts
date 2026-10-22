import type { Job } from "bullmq";

/** Cola técnica para verificar que el worker y Redis funcionan. */
export const SYSTEM_QUEUE = "system";

export type SystemJobData = { sentAt: string };
export type SystemJobResult = { pong: true; latencyMs: number };

export async function processSystemJob(
  job: Pick<Job<SystemJobData>, "name" | "data">,
): Promise<SystemJobResult> {
  if (job.name !== "ping")
    throw new Error(`Job desconocido en la cola ${SYSTEM_QUEUE}: ${job.name}`);
  return { pong: true, latencyMs: Date.now() - new Date(job.data.sentAt).getTime() };
}
