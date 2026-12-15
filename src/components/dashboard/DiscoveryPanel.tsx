// Analytics -> "From the Duka app": what Duka's discovery engine did for the
// store in the period, as a funnel from "shown in the app" to orders.
import { Heart, Smartphone } from "lucide-react";
import type { DiscoveryStats } from "@/lib/discovery-stats";
import { pctChange } from "@/lib/analytics";
import { ColumnChart } from "@/components/dashboard/charts";
import { StatTile, count, naira } from "@/components/dashboard/charts-static";

export default function DiscoveryPanel({ stats }: { stats: DiscoveryStats }) {
  const c = stats.current;
  const p = stats.previous;
  const steps = [
    { label: "Saw your store or products", value: c.impression },
    { label: "Opened your store", value: c.store_open },
    { label: "Viewed a product", value: c.product_view },
    { label: "Saved a product", value: c.save },
    { label: "Added to cart", value: c.add_to_cart },
    { label: "Went to checkout", value: c.checkout },
  ];
  const top = Math.max(1, ...steps.map((s) => s.value));
  const nothing = steps.every((s) => s.value === 0) && c.visits === 0 && c.orders === 0 && stats.followers.total === 0;

  return (
    <section className="space-y-4 rounded-2xl border border-surface-100 bg-white p-5 dark:border-surface-800 dark:bg-surface-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <h2 className="flex items-center gap-2 font-bold text-surface-900 dark:text-white">
          <Smartphone className="h-4 w-4" /> From the Duka app
        </h2>
        <p className="mt-1 text-sm text-surface-500 dark:text-surface-400">
          Shoppers who found you while browsing the Duka app, in the last {stats.days} days. Counts are shoppers per day, not taps.
        </p>
      </div>
      <div className="flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-sm dark:bg-rose-500/10" title="Shoppers who follow your store in the Duka app see your new products first">
        <Heart className="h-4 w-4 text-rose-500" />
        <span className="font-bold text-surface-900 dark:text-white">{count(stats.followers.total)}</span>
        <span className="text-surface-600 dark:text-surface-300">follower{stats.followers.total === 1 ? "" : "s"}</span>
        {stats.followers.recent > 0 && <span className="font-semibold text-green-700 dark:text-green-400">+{count(stats.followers.recent)}</span>}
      </div>
      </div>

      {nothing ? (
        <p className="rounded-xl bg-surface-50 p-4 text-sm text-surface-600 dark:bg-surface-800/50 dark:text-surface-300">
          No activity from the app yet. Products with clear photos and prices, and a location set in Settings, show up more often to shoppers nearby.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Shown in the app" value={count(c.impression)} delta={pctChange(c.impression, p.impression)} />
            <StatTile label="Store visits from the app" value={count(c.visits)} delta={pctChange(c.visits, p.visits)} hint="Opened your website from Duka" />
            <StatTile label="Orders from the app" value={count(c.orders)} delta={pctChange(c.orders, p.orders)} />
            <StatTile label="Sales from the app" value={naira(c.revenue)} delta={pctChange(c.revenue, p.revenue)} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <ColumnChart
              title="Shoppers who saw you"
              subtitle={`${count(c.impression)} times · ${count(c.store_open)} opened your store`}
              data={stats.series.map((d) => ({ date: d.day, value: d.impressions }))}
              format="shoppers"
            />
            <div className="rounded-2xl border border-surface-100 p-4 dark:border-surface-800">
              <p className="font-semibold text-surface-900 dark:text-white">From browsing to buying</p>
              <p className="mb-3 text-xs text-surface-500 dark:text-surface-400">How far shoppers got with your store in the app</p>
              <ul className="space-y-2.5">
                {steps.map((s) => (
                  <li key={s.label}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className="text-surface-700 dark:text-surface-300">{s.label}</span>
                      <span className="font-semibold tabular-nums text-surface-900 dark:text-white">{count(s.value)}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-surface-100 dark:bg-surface-800">
                      <div className="h-full rounded-full bg-amber-400" style={{ width: `${Math.max(s.value ? 2 : 0, (s.value / top) * 100)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-surface-500 dark:text-surface-400">
                An order counts as from the app when the buyer first came from Duka, or visited from the app in the 7 days before ordering.
              </p>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
