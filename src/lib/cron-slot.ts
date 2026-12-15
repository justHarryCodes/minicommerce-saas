// Kept apart from lib/cron.ts so it can be used without loading every job.
/** The 30-minute slot a time falls in, so the same tick is never queued twice. */
export function cronSlot(d = new Date()): string {
  const m = Math.floor(d.getUTCMinutes() / 30) * 30;
  // No ":" (BullMQ job ids can't contain it): 2026-12-08T10-30
  return `${d.toISOString().slice(0, 13)}-${String(m).padStart(2, "0")}`;
}
