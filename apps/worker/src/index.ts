import { existsSync } from "node:fs";
import { Queue, QueueEvents, Worker } from "bullmq";
import { Redis } from "ioredis";
import { processSystemJob, SYSTEM_QUEUE, type SystemJobData } from "./queues.js";

// En local las variables viven en el .env de la raíz del monorepo.
if (existsSync("../../.env")) process.loadEnvFile("../../.env");

const redisUrl = process.env.REDIS_URL;
if (!redisUrl) throw new Error("Falta la variable de entorno REDIS_URL");

// BullMQ necesita maxRetriesPerRequest: null en las conexiones de los workers.
const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });

const worker = new Worker<SystemJobData>(SYSTEM_QUEUE, processSystemJob, { connection });
const queue = new Queue<SystemJobData>(SYSTEM_QUEUE, { connection });
const eventsConnection = new Redis(redisUrl, { maxRetriesPerRequest: null });
const events = new QueueEvents(SYSTEM_QUEUE, { connection: eventsConnection });

worker.on("failed", (job, err) => console.error(`Job ${job?.id} falló:`, err.message));

await worker.waitUntilReady();
const job = await queue.add(
  "ping",
  { sentAt: new Date().toISOString() },
  { removeOnComplete: true },
);
const result = await job.waitUntilFinished(events, 10_000);
console.log(`Worker listo (Redis OK, ping → pong en ${result.latencyMs} ms)`);

async function shutdown() {
  await Promise.all([worker.close(), queue.close(), events.close()]);
  connection.disconnect();
  eventsConnection.disconnect();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
