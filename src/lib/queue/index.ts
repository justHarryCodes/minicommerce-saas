// Background jobs on Redis (BullMQ). The web app hands slow work to the queue
// and answers straight away; a separate worker process (worker/index.ts,
// `npm run worker`, its own PM2 app) does the work: compressing and backing
// up media, sending campaigns and broadcasts, the 30-minute scheduled jobs.
//
// Safe by default: if Redis is down or no worker is running (it writes a
// heartbeat every few seconds), enqueue() returns false and the caller does
// the work itself, as before. Nothing depends on the worker being up.

import type { Queue } from "bullmq";
import IORedis from "ioredis";
import { safeRedis } from "@/lib/redis";

export const QUEUE_NAME = "duka";
export const HEARTBEAT_KEY = "worker:heartbeat";
export const HEARTBEAT_TTL_S = 30;

/** Every job the worker knows, with its data. */
export interface JobData {
  /** Copy an uploaded product photo (already compressed) to R2 */
  "media.backup-image": { url: string; publicId: string };
  /** Compress a reel to 5-10 MB, swap it in, back it up to R2 */
  "media.reel": { reelId: string; storeId: string };
  /** Send an Admin campaign to its audience */
  "campaign.run": { campaignId: string };
  /** Send pending broadcast emails */
  "broadcast.send": { broadcastId?: string; budget: number };
  /** The scheduled jobs (reminders, payments, domains, growth...) */
  "cron.tick": { slot: string };
}
export type JobName = keyof JobData;

declare global {
  var _queueConn: IORedis | undefined;
  var _queue: Queue | undefined;
}

/** BullMQ needs its own connection (blocking commands, no per-request retry limit). */
export function queueConnection(): IORedis {
  globalThis._queueConn ??= new IORedis(process.env.REDIS_URL ?? "redis://localhost:6379", {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: true,
    connectTimeout: 2_000,
  });
  return globalThis._queueConn;
}

async function queue(): Promise<Queue> {
  if (!globalThis._queue) {
    const { Queue } = await import("bullmq");
    globalThis._queue = new Queue(QUEUE_NAME, {
      connection: queueConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 15_000 },
        removeOnComplete: { age: 24 * 3600, count: 1000 },
        removeOnFail: { age: 7 * 24 * 3600 },
      },
    });
  }
  return globalThis._queue;
}

/** Is a worker process running right now? (it refreshes this key every few seconds) */
export async function workerAlive(): Promise<boolean> {
  return !!(await safeRedis((r) => r.get(HEARTBEAT_KEY), null));
}

/**
 * Queue a job for the worker. Returns false (and queues nothing) when there's
 * no live worker or Redis is unreachable: the caller should do the work itself.
 * `jobId` makes the job run once even if it's queued twice.
 */
export async function enqueue<N extends JobName>(name: N, data: JobData[N], opts: { jobId?: string; delayMs?: number; priority?: number } = {}): Promise<boolean> {
  if (process.env.QUEUE_DISABLED === "1") return false;
  if (!(await workerAlive())) return false;
  try {
    const q = await queue();
    await Promise.race([
      q.add(name, data, { jobId: opts.jobId, delay: opts.delayMs, priority: opts.priority }),
      new Promise((_, reject) => setTimeout(() => reject(new Error("queue timeout")), 2_000)),
    ]);
    return true;
  } catch (e) {
    console.error(`[queue] couldn't queue ${name}:`, e instanceof Error ? e.message : e);
    return false;
  }
}
