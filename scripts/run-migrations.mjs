import { createRequire } from "module";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const require = createRequire(import.meta.url);
const { Client } = require("pg");

const __dirname = dirname(fileURLToPath(import.meta.url));

// Load DATABASE_URL from .env if not already set
if (!process.env.DATABASE_URL) {
  try {
    const env = readFileSync(join(__dirname, "../.env"), "utf8");
    for (const line of env.split("\n")) {
      const match = line.match(/^DATABASE_URL=(.+)$/);
      if (match) { process.env.DATABASE_URL = match[1].trim(); break; }
    }
  } catch {}
}

// Ordered list — add new migrations at the bottom only
const MIGRATIONS = [
  { name: "admin-migration.sql",            path: join(__dirname, "admin-migration.sql") },
  { name: "visits-migration.sql",           path: join(__dirname, "visits-migration.sql") },
  { name: "plans-migration.sql",            path: join(__dirname, "plans-migration.sql") },
  { name: "storefront-migration.sql",       path: join(__dirname, "storefront-migration.sql") },
  { name: "features-migration.sql",         path: join(__dirname, "features-migration.sql") },
  { name: "payment-security-migration.sql", path: join(__dirname, "payment-security-migration.sql") },
  { name: "bank-accounts-migration.sql",    path: join(__dirname, "bank-accounts-migration.sql") },
  { name: "storefront-theme-migration.sql", path: join(__dirname, "storefront-theme-migration.sql") },
  { name: "add_reels.sql",                  path: join(__dirname, "../migrations/add_reels.sql") },
  { name: "bank-accounts-dedup.sql",        path: join(__dirname, "bank-accounts-dedup.sql") },
  { name: "orders-payment-method-fix.sql",  path: join(__dirname, "orders-payment-method-fix.sql") },
  { name: "affiliate-migration.sql",           path: join(__dirname, "affiliate-migration.sql") },
  { name: "affiliate-firebase-migration.sql",  path: join(__dirname, "affiliate-firebase-migration.sql") },
  { name: "plans-dedup-migration.sql",          path: join(__dirname, "plans-dedup-migration.sql") },
  { name: "mobile-push-tokens-migration.sql",   path: join(__dirname, "mobile-push-tokens-migration.sql") },
  { name: "freemium-migration.sql",             path: join(__dirname, "freemium-migration.sql") },
  { name: "reels-plan-limit-migration.sql",     path: join(__dirname, "reels-plan-limit-migration.sql") },
  { name: "add_ai_and_theme_features.sql",      path: join(__dirname, "../migrations/add_ai_and_theme_features.sql") },
  { name: "add_account_deletion.sql",           path: join(__dirname, "../migrations/add_account_deletion.sql") },
  { name: "referral_reward_idempotency.sql",    path: join(__dirname, "../migrations/referral_reward_idempotency.sql") },
  { name: "web_push_subscriptions.sql",         path: join(__dirname, "../migrations/web_push_subscriptions.sql") },
  { name: "ai_usage_log_nullable_store.sql",    path: join(__dirname, "../migrations/ai_usage_log_nullable_store.sql") },
  { name: "product_sizes.sql",                  path: join(__dirname, "../migrations/product_sizes.sql") },
  { name: "storefront_themes.sql",              path: join(__dirname, "../migrations/storefront_themes.sql") },
  { name: "store_delivery_time_frame.sql",      path: join(__dirname, "../migrations/store_delivery_time_frame.sql") },
  { name: "checkout_tier1.sql",                 path: join(__dirname, "../migrations/checkout_tier1.sql") },
  { name: "tier2_commerce.sql",                 path: join(__dirname, "../migrations/tier2_commerce.sql") },
  { name: "tier3_verticals.sql",                path: join(__dirname, "../migrations/tier3_verticals.sql") },
  { name: "tier4_growth.sql",                   path: join(__dirname, "../migrations/tier4_growth.sql") },
  { name: "plan_features.sql",                  path: join(__dirname, "../migrations/plan_features.sql") },
  { name: "payments_and_theme_store.sql",       path: join(__dirname, "../migrations/payments_and_theme_store.sql") },
  { name: "product_details.sql",                path: join(__dirname, "../migrations/product_details.sql") },
  { name: "duka_pay.sql",                       path: join(__dirname, "../migrations/duka_pay.sql") },
  { name: "checkout_switches.sql",              path: join(__dirname, "../migrations/checkout_switches.sql") },
  { name: "product_views.sql",                  path: join(__dirname, "../migrations/product_views.sql") },
  { name: "yearly_billing.sql",                 path: join(__dirname, "../migrations/yearly_billing.sql") },
  { name: "seo.sql",                            path: join(__dirname, "../migrations/seo.sql") },
  { name: "product_likes.sql",                  path: join(__dirname, "../migrations/product_likes.sql") },
  { name: "social_channels.sql",                path: join(__dirname, "../migrations/social_channels.sql") },
  { name: "platform_blog.sql",                  path: join(__dirname, "../migrations/platform_blog.sql") },
  { name: "free_plan_taste.sql",                path: join(__dirname, "../migrations/free_plan_taste.sql") },
  { name: "growth_engine.sql",                  path: join(__dirname, "../migrations/growth_engine.sql") },
  { name: "growth_automations.sql",             path: join(__dirname, "../migrations/growth_automations.sql") },
  { name: "growth_phase3.sql",                  path: join(__dirname, "../migrations/growth_phase3.sql") },
  { name: "vendor_grants.sql",                  path: join(__dirname, "../migrations/vendor_grants.sql") },
  { name: "broadcast_theme.sql",                path: join(__dirname, "../migrations/broadcast_theme.sql") },
  { name: "site_leads.sql",                     path: join(__dirname, "../migrations/site_leads.sql") },
  { name: "vendor_feedback.sql",                path: join(__dirname, "../migrations/vendor_feedback.sql") },
];

async function run() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });

  console.log("Connecting to database…");
  await client.connect();
  console.log("Connected.\n");

  // Create migration tracking table if it doesn't exist
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name       TEXT        PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  // Fetch already-applied migrations
  const { rows } = await client.query("SELECT name FROM schema_migrations");
  const applied = new Set(rows.map((r) => r.name));

  let ran = 0;
  let skipped = 0;

  for (const migration of MIGRATIONS) {
    if (applied.has(migration.name)) {
      console.log(`  skip  ${migration.name} (already applied)`);
      skipped++;
      continue;
    }

    process.stdout.write(`  run   ${migration.name} … `);
    try {
      const sql = readFileSync(migration.path, "utf8");
      // Run migration + record it atomically
      await client.query("BEGIN");
      await client.query(sql);
      await client.query(
        "INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT DO NOTHING",
        [migration.name]
      );
      await client.query("COMMIT");
      console.log("✓");
      ran++;
    } catch (err) {
      await client.query("ROLLBACK").catch(() => {});
      console.log("✗ FAILED");
      console.error(`     ${err.message}\n`);
      // Don't exit — let remaining migrations attempt to run
    }
  }

  await client.end();
  console.log(`\nMigrations: ${ran} applied, ${skipped} skipped.`);
}

run().catch((err) => {
  console.error("Fatal:", err.message);
  process.exit(1);
});
