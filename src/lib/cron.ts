// The scheduled jobs, run every 30 minutes (by the worker when it's running,
// otherwise straight from /api/cron/jobs): abandoned-cart and appointment
// reminders, custom domains vs plan, missed payments, setup nudges, catalog
// sync, growth follow-ups and broadcast batches.
import { sendDueCartReminders } from "@/lib/notify/cart-reminders";
import { sendDueBookingReminders } from "@/lib/notify/booking-reminders";
import { refreshPendingDomains, syncCustomDomainsWithPlans } from "@/lib/domains";
import { reconcilePendingPayments } from "@/lib/payments";
import { getPlatformSettings } from "@/lib/admin-auth";
import { sendDueSetupReminders } from "@/lib/notify/setup-reminders";
import { syncAllCatalogs } from "@/lib/meta/catalog";
import { sendDueGrowthMessages } from "@/lib/growth-automations";
import { sendBroadcastBatch } from "@/lib/growth-broadcasts";
import { refreshStoreQuality } from "@/lib/store-quality";

export async function runScheduledJobs() {
  const settings = await getPlatformSettings().catch(() => null);
  const [carts, bookings, domains, payments, setupReminders, catalogs, growth, broadcasts, quality] = await Promise.all([
    sendDueCartReminders(),
    sendDueBookingReminders(),
    // Domains Cloudflare has verified since we last looked, then plan sync
    refreshPendingDomains().then(async (pending) => ({ pending, ...(await syncCustomDomainsWithPlans()) })),
    // Paystack checkouts still pending: settle missed webhooks, close abandoned ones
    reconcilePendingPayments(),
    // Nudge vendors who haven't finished setting up (day 1, 3, 7, 14)
    sendDueSetupReminders({ enabled: settings?.setup_reminders_enabled ?? true }).catch((err) => ({
      stores: 0,
      signups: 0,
      skipped: err instanceof Error ? err.message : "failed",
    })),
    // WhatsApp / Meta catalogs <-> Duka products, both ways (does nothing without Meta keys)
    syncAllCatalogs().catch((err) => ({ stores: 0, failed: 0, error: err instanceof Error ? err.message : "failed" })),
    // Growth engine follow-ups: welcome code reminder, review request, win-back (Pro stores)
    sendDueGrowthMessages().catch((err) => ({ stores: 0, sent: 0, failed: 0, skipped: err instanceof Error ? err.message : "failed" })),
    // Vendors' broadcasts still being sent
    sendBroadcastBatch(300).catch((err) => ({ sent: 0, failed: 0, error: err instanceof Error ? err.message : "failed" })),
    // Duka app ranking: every store's quality score (does nothing if it ran in the last 6 hours)
    refreshStoreQuality().catch((err) => ({ stores: 0, error: err instanceof Error ? err.message : "failed" })),
  ]);
  return { carts, bookings, domains, payments, setupReminders, catalogs, growth, broadcasts, quality };
}
