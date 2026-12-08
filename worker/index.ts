// Duka background worker: runs the jobs the web app queues on Redis
// (lib/queue). Start it next to the web app:
//
//   npm run worker                 (or with PM2: pm2 start ecosystem.config.cjs)
//
// It loads the same .env as the app, writes a heartbeat to Redis every few
// seconds (the app only queues work while it sees one), and shuts down
// cleanly on SIGTERM so PM2 restarts never cut a job in half.
import "./env";
import { Worker } from "bullmq";
import { HEARTBEAT_KEY, HEARTBEAT_TTL_S, QUEUE_NAME, queueConnection, type JobName } from "@/lib/queue";
import { HANDLERS } from "@/lib/queue/jobs";

const CONCURRENCY = Number(process.env.WORKER_CONCURRENCY ?? 3);
const connection = queueConnection();

const worker = new Worker(
  QUEUE_NAME,
  async (job) => {
    const handler = HANDLERS[job.name as JobName] as ((d: unknown) => Promise<unknown>) | undefined;
    if (!handler) throw new Error(`Unknown job ${job.name}`);
    const started = Date.now();
    const result = await handler(job.data);
    console.log(`[worker] ${job.name} #${job.id} done in ${Date.now() - started} ms`, JSON.stringify(result ?? {}).slice(0, 300));
    return result;
  },
  {
    connection,
    concurrency: CONCURRENCY,
    // A long video encode must not be taken over by another worker
    lockDuration: 10 * 60_000,
  },
);

worker.on("failed", (job, err) => console.error(`[worker] ${job?.name} #${job?.id} failed (try ${job?.attemptsMade}):`, err.message));
worker.on("error", (err) => console.error("[worker]", err.message));

// Heartbeat: the web app checks this before queueing anything
async function beat() {
  await connection.set(HEARTBEAT_KEY, String(Date.now()), "EX", HEARTBEAT_TTL_S).catch(() => {});
}
void connection.connect().catch(() => {}).then(beat);
const timer = setInterval(beat, 10_000);

async function shutdown(signal: string) {
  console.log(`[worker] ${signal}: finishing current jobs…`);
  clearInterval(timer);
  await connection.del(HEARTBEAT_KEY).catch(() => {});
  await worker.close();
  await connection.quit().catch(() => {});
  process.exit(0);
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

console.log(`[worker] listening on "${QUEUE_NAME}" (concurrency ${CONCURRENCY})`);
