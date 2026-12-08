import { verifySession } from './auth'
import { queryOne, query } from './db'
import { getOrSet } from './redis'
import { clampDiscount, DEFAULT_YEARLY_DISCOUNT } from './plan-pricing'

export interface AdminUser {
  firebaseUid: string
  email: string
  name?: string
  role: 'super_admin' | 'admin'
}

export interface PlatformSettings {
  require_setup_fee: boolean
  setup_fee_amount: number
  setup_fee_duration_months: number
  require_subscription: boolean
  monthly_fee_amount: number
  require_nin_verification: boolean
  allow_new_registrations: boolean
  require_plan_subscription: boolean
  reels_monthly_limit: number
  /** Stores may offer manual bank transfer at checkout (turn off once Duka Pay carries payments) */
  allow_manual_transfers: boolean
  /** Discount for paying a plan yearly, in percent (0–50) */
  yearly_discount_percent: number
  /** Remind vendors (email + push) to finish setting up their store */
  setup_reminders_enabled: boolean
}

const SETTING_DEFAULTS: PlatformSettings = {
  require_setup_fee: false,
  setup_fee_amount: 10000,
  setup_fee_duration_months: 2,
  require_subscription: false,
  monthly_fee_amount: 5000,
  require_nin_verification: false,
  allow_new_registrations: true,
  require_plan_subscription: false,
  reels_monthly_limit: 20,
  allow_manual_transfers: true,
  yearly_discount_percent: DEFAULT_YEARLY_DISCOUNT,
  setup_reminders_enabled: true,
}

// Emails that are automatically granted super_admin on first login.
// Set ADMIN_EMAILS (comma-separated) in your .env — never hardcode here.
const ADMIN_EMAILS = new Set(
  (process.env.ADMIN_EMAILS ?? process.env.ADMIN_EMAIL ?? '')
    .split(',')
    .map(e => e.trim().toLowerCase())
    .filter(Boolean)
)

// Verify the current session belongs to an active admin.
// Auto-seeds the admin_users row on the very first login for recognised admin emails.
export async function verifyAdminSession(): Promise<AdminUser | null> {
  const session = await verifySession()
  if (!session) return null

  let row = await queryOne<{
    firebase_uid: string
    email: string
    name: string | null
    role: string
    is_active: boolean
  }>('SELECT * FROM admin_users WHERE firebase_uid = $1 AND is_active = true', [
    session.firebaseUid,
  ])

  // Auto-seed: recognised admin email logging in for the first time
  // Only an email Firebase has verified: anyone can create an (unverified)
  // account that merely claims the admin's address.
  if (!row && session.emailVerified && ADMIN_EMAILS.has(session.email.toLowerCase())) {
    await query(
      `INSERT INTO admin_users (firebase_uid, email, name, role)
       VALUES ($1, $2, $3, 'super_admin')
       ON CONFLICT (firebase_uid) DO UPDATE SET is_active = true`,
      [session.firebaseUid, session.email, session.displayName ?? null]
    )
    row = await queryOne<{
      firebase_uid: string
      email: string
      name: string | null
      role: string
      is_active: boolean
    }>('SELECT * FROM admin_users WHERE firebase_uid = $1', [session.firebaseUid])
  }

  if (!row) return null

  return {
    firebaseUid: row.firebase_uid,
    email: row.email,
    name: row.name ?? undefined,
    role: row.role as AdminUser['role'],
  }
}

// Write an entry to the admin audit log
export async function logAdminAction(opts: {
  adminUid: string
  adminEmail: string
  action: string
  targetType?: string
  targetId?: string
  details?: Record<string, unknown>
}) {
  await query(
    `INSERT INTO admin_audit_log (admin_uid, admin_email, action, target_type, target_id, details)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      opts.adminUid,
      opts.adminEmail,
      opts.action,
      opts.targetType ?? null,
      opts.targetId ?? null,
      opts.details ? JSON.stringify(opts.details) : null,
    ]
  )
}

// Coerces a stored setting value (native JSON boolean or legacy 'true'/'false'
// string) to a boolean, falling back to the documented default when the key
// is missing from platform_settings entirely — a bare `raw.x === 'true'`
// silently resolves to `false` on a missing key, ignoring the default.
function toBool(raw: unknown, fallback: boolean): boolean {
  if (raw === undefined) return fallback
  if (typeof raw === 'boolean') return raw
  return raw === 'true'
}

export const PLATFORM_SETTINGS_KEY = 'platform:settings'

// Read on many requests (checkout, billing, cron) and changed only by an admin,
// so cached in Redis; the settings route clears it on save.
export async function getPlatformSettings(): Promise<PlatformSettings> {
  return (await getOrSet(PLATFORM_SETTINGS_KEY, loadPlatformSettings, 300)) ?? loadPlatformSettings()
}

// Fetch all platform settings, merging with defaults
async function loadPlatformSettings(): Promise<PlatformSettings> {
  const rows = await query<{ key: string; value: unknown }>(
    'SELECT key, value FROM platform_settings',
    []
  )

  const raw = Object.fromEntries(rows.map((r) => [r.key, r.value]))

  return {
    require_setup_fee: toBool(raw.require_setup_fee, SETTING_DEFAULTS.require_setup_fee),
    setup_fee_amount: Number(raw.setup_fee_amount ?? SETTING_DEFAULTS.setup_fee_amount),
    setup_fee_duration_months: Number(
      raw.setup_fee_duration_months ?? SETTING_DEFAULTS.setup_fee_duration_months
    ),
    require_subscription: toBool(raw.require_subscription, SETTING_DEFAULTS.require_subscription),
    monthly_fee_amount: Number(raw.monthly_fee_amount ?? SETTING_DEFAULTS.monthly_fee_amount),
    require_nin_verification: toBool(
      raw.require_nin_verification,
      SETTING_DEFAULTS.require_nin_verification
    ),
    allow_new_registrations: toBool(
      raw.allow_new_registrations,
      SETTING_DEFAULTS.allow_new_registrations
    ),
    require_plan_subscription: toBool(
      raw.require_plan_subscription,
      SETTING_DEFAULTS.require_plan_subscription
    ),
    reels_monthly_limit: Number(raw.reels_monthly_limit ?? SETTING_DEFAULTS.reels_monthly_limit),
    allow_manual_transfers: toBool(raw.allow_manual_transfers, SETTING_DEFAULTS.allow_manual_transfers),
    yearly_discount_percent: clampDiscount(raw.yearly_discount_percent ?? SETTING_DEFAULTS.yearly_discount_percent),
    setup_reminders_enabled: toBool(raw.setup_reminders_enabled, SETTING_DEFAULTS.setup_reminders_enabled),
  }
}
