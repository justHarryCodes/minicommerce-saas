"use client";

import { friendlySignupError } from "@/lib/meta/signup-errors";
import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Loader2,
  MessageCircle,
  Pause,
  Play,
  RefreshCw,
  ShoppingBag,
  Unplug,
} from "lucide-react";
import SocialIcon from "@/components/SocialIcon";

// Dashboard -> Channels -> WhatsApp shop. Shoppers browse, add to cart and
// check out inside WhatsApp; the vendor connects their number with Meta's
// popup (Embedded Signup). Hidden behind "coming soon" until the platform's
// Meta keys are set.

interface Status {
  available: boolean;
  included: boolean;
  embeddedSignup: { appId: string; configId: string; version: string; featureType: string | null } | null;
  /** Meta's hosted signup page (link), when configured */
  hostedSignup: string | null;
  admin: { missing: string[]; testNumber: boolean } | null;
  connection: {
    display_name: string | null;
    display_phone: string | null;
    status: "active" | "paused" | "error";
    token_source: string;
    connected_at: string;
    last_error: string | null;
    catalog_id: string | null;
    catalog_synced_at: string | null;
    catalog_error: string | null;
    catalog_items: number;
    /** Can shoppers reach the number? false = not registered yet; null = couldn't tell */
    live?: boolean | null;
    /** Meta's checks that can hold back replies */
    health?: { account_review_status?: string; name_status?: string } | null;
    /** Why the bot's latest reply didn't reach the customer, if it didn't */
    reply_error?: string | null;
    delivery_error_at?: string | null;
    /** Shared with the WhatsApp Business app on the vendor's phone (coexistence) */
    businessApp?: boolean;
  } | null;
  stats: { chats: number; carts: number; orders: number } | null;
}

declare global {
  interface Window {
    FB?: {
      init: (o: Record<string, unknown>) => void;
      login: (
        cb: (r: { authResponse?: { code?: string } }) => void,
        o: Record<string, unknown>,
      ) => void;
    };
    fbAsyncInit?: () => void;
  }
}

function loadFacebookSdk(appId: string, version: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.FB) return resolve();
    window.fbAsyncInit = () => {
      window.FB!.init({ appId, autoLogAppEvents: true, xfbml: false, version });
      resolve();
    };
    const s = document.createElement("script");
    s.src = "https://connect.facebook.net/en_US/sdk.js";
    s.async = true;
    s.defer = true;
    s.crossOrigin = "anonymous";
    s.onerror = () =>
      reject(
        new Error(
          "Couldn't load Facebook. Check your connection or ad blocker.",
        ),
      );
    document.body.appendChild(s);
  });
}

const FEATURES = [
  "Shoppers say hi and get your menu, categories and products with photos and prices",
  "They add to cart in the chat and check out on your store with the cart already filled in",
  "Order updates (confirmed, shipped, delivered) go back to the same chat",
  "Questions for you are passed to your phone as notifications",
];

export default function WhatsAppChannel() {
  const [s, setS] = useState<Status | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const signup = useRef<{
    wabaId?: string;
    phoneNumberId?: string;
    businessId?: string;
    businessApp?: boolean;
  }>({});

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard/whatsapp").catch(() => null);
    setS(res?.ok ? await res.json() : null);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  // Load Facebook's SDK as soon as the popup is available, so a click opens
  // the popup straight away. Waiting for the script inside the click loses
  // the "user gesture": browsers then block the popup or open Facebook in the
  // same tab, where it never returns to Duka.
  useEffect(() => {
    if (s?.embeddedSignup && s.included && !s.connection) {
      loadFacebookSdk(s.embeddedSignup.appId, s.embeddedSignup.version).catch(() => {});
    }
  }, [s]);

  // Back from Meta's hosted signup page (/api/meta/es-callback -> ?whatsapp=...)
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const r = sp.get("whatsapp");
    if (!r) return;
    if (r === "connected" && sp.get("message"))
      toast(`WhatsApp connected, but one step needs a retry: ${sp.get("message")}`, { icon: "⚠️", duration: 12000 });
    else if (r === "connected")
      toast.success("WhatsApp connected 🎉 Send your number a 'Hi' to try it.");
    else
      toast.error(
        sp.get("message")
          ? friendlySignupError(sp.get("message"))
          : r === "cancelled"
            ? "WhatsApp signup was cancelled."
            : "Couldn't connect WhatsApp.",
        { duration: 12000 },
      );
    sp.delete("whatsapp");
    sp.delete("message");
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${sp.toString() ? `?${sp}` : ""}`,
    );
  }, []);

  // Meta's popup (Embedded Signup v4) reports the chosen account and number by postMessage:
  // FINISH {waba_id, phone_number_id}, FINISH_ONLY_WABA (no number), CANCEL, ERROR
  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (!e.origin.endsWith("facebook.com")) return;
      try {
        const d = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        if (d?.type !== "WA_EMBEDDED_SIGNUP") return;
        if (String(d.event).startsWith("FINISH") && d.data) {
          signup.current = {
            wabaId: d.data.waba_id,
            phoneNumberId: d.data.phone_number_id,
            businessId: d.data.business_id,
            // Connected from the WhatsApp Business app (coexistence)
            businessApp: d.event === "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING",
          };
        } else if (d.event === "ERROR") {
          toast.error(friendlySignupError(d.data?.error_message), { duration: 12000 });
        }
      } catch {
        /* not ours */
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  /** The API's reply on success (e.g. { ok, warning }), or null after showing the error. */
  async function call(method: string, body?: unknown, label = method): Promise<Record<string, unknown> | null> {
    setBusy(label);
    try {
      const res = await fetch("/api/dashboard/whatsapp", {
        method,
        headers: { "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(
          data.error ??
            (res.status >= 500
              ? "Duka couldn't finish connecting WhatsApp. Please try again in a minute."
              : "Something went wrong"),
        );
      await load();
      return data;
    } catch (e) {
      // The server's messages are already written for the vendor, step by step
      toast.error(e instanceof Error ? e.message : "Something went wrong", { duration: 12000 });
      await load();
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function syncNow() {
    setBusy("sync");
    try {
      const res = await fetch("/api/dashboard/whatsapp/catalog", {
        method: "POST",
      });
      const r = await res.json().catch(() => ({}));
      if (!res.ok || !r.ok) throw new Error(r.error ?? "Sync failed");
      const parts = [
        r.pushed && `${r.pushed} sent to WhatsApp`,
        r.imported && `${r.imported} new from WhatsApp`,
        r.pulled && `${r.pulled} updated from WhatsApp`,
        r.removed && `${r.removed} removed`,
        r.hidden && `${r.hidden} hidden (deleted in WhatsApp)`,
        r.skipped && `${r.skipped} skipped (plan limit or missing price)`,
      ].filter(Boolean);
      toast.success(
        parts.length
          ? `Synced: ${parts.join(", ")}`
          : "Everything's already in sync",
      );
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Sync failed");
      await load();
    } finally {
      setBusy(null);
    }
  }

  async function connect() {
    if (!s?.embeddedSignup) return;
    setBusy("connect");
    try {
      // Normally already loaded (see above); only waits on a very fast click
      if (!window.FB) await loadFacebookSdk(s.embeddedSignup.appId, s.embeddedSignup.version);
      signup.current = {};
      const { configId, featureType } = s.embeddedSignup;
      const code = await new Promise<string | null>((resolve) =>
        window.FB!.login((r) => resolve(r.authResponse?.code ?? null), {
          config_id: configId,
          response_type: "code",
          override_default_response_type: true,
          // Embedded Signup v4; featureType picks the flow the configuration is for
          // (e.g. numbers already on the WhatsApp Business app)
          extras: { setup: {}, sessionInfoVersion: "3", ...(featureType ? { featureType } : {}) },
        }),
      );
      // Meta's FINISH message can land just after the login callback
      for (let i = 0; code && !signup.current.phoneNumberId && i < 10; i++)
        await new Promise((r) => setTimeout(r, 150));
      const { wabaId, phoneNumberId, businessId, businessApp } = signup.current;
      if (!code) {
        setBusy(null);
        return toast.error(
          wabaId && !phoneNumberId
            ? "Pick or add a phone number in the popup so shoppers have a number to message."
            : "Connection wasn't finished. Try again and tap Finish on the last step.",
        );
      }
      const done = await call(
        "POST",
        {
          action: "embedded_signup",
          code,
          // Duka finds them from the token if Meta didn't report them
          ...(wabaId ? { wabaId } : {}),
          ...(phoneNumberId ? { phoneNumberId } : {}),
          ...(businessId ? { businessId } : {}),
          ...(businessApp ? { businessApp: true } : {}),
        },
        "connect",
      );
      if (done?.warning)
        toast(`WhatsApp connected, but one step needs a retry: ${done.warning}`, { icon: "⚠️", duration: 12000 });
      else if (done)
        toast.success(
          "WhatsApp connected 🎉 Send your number a 'Hi' to try it.",
        );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't open Facebook");
      setBusy(null);
    }
  }

  const card =
    "rounded-2xl border border-surface-100 bg-white p-5 dark:border-surface-800 dark:bg-surface-900";
  const btn =
    "inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50";

  if (!s) {
    return (
      <div
        className={`${card} flex items-center gap-2 text-sm text-surface-500`}
      >
        <Loader2 className="h-4 w-4 animate-spin" /> Loading WhatsApp…
      </div>
    );
  }

  const title = (
    <div className="flex items-center gap-3">
      <SocialIcon name="whatsapp" size={40} label="" className="rounded-xl" />
      <div className="min-w-0">
        <p className="font-semibold text-surface-900 dark:text-white">
          WhatsApp shop
        </p>
        <p className="text-sm text-surface-500 dark:text-surface-400">
          Let customers shop and check out inside WhatsApp.
        </p>
      </div>
    </div>
  );

  const list = (
    <ul className="mt-4 space-y-1.5">
      {FEATURES.map((f) => (
        <li
          key={f}
          className="flex gap-2 text-sm text-surface-700 dark:text-surface-300"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#25D366]" />{" "}
          {f}
        </li>
      ))}
    </ul>
  );

  // Not switched on for this deployment yet
  if (!s.available) {
    return (
      <div className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          {title}
          <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
            Coming soon
          </span>
        </div>
        {list}
        {s.admin && (
          <p className="mt-4 rounded-xl bg-surface-50 p-3 text-xs text-surface-500 dark:bg-surface-800">
            <strong>Admin:</strong> add{" "}
            {s.admin.missing.join(", ") || "the Meta keys"} to the server
            environment to switch this on.
          </p>
        )}
      </div>
    );
  }

  const c = s.connection;
  if (!c) {
    return (
      <div className={card}>
        {title}
        {list}
        {!s.included && (
          <a
            href="/dashboard/billing"
            className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-950/30 dark:text-amber-200"
          >
            <span>
              The WhatsApp shop add-on isn&apos;t active for your store yet.
            </span>
            <span className="shrink-0 font-bold underline">See plans</span>
          </a>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          {s.embeddedSignup && (
            <button
              type="button"
              onClick={connect}
              disabled={!!busy || !s.included}
              className={`${btn} bg-[#25D366] text-white hover:bg-[#1ebe5a]`}
            >
              {busy === "connect" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <SocialIcon name="whatsapp" size={18} label="" className="rounded-[4px]" />
              )}{" "}
              Connect WhatsApp
            </button>
          )}
          {s.hostedSignup && s.included && (
            <a
              href={s.hostedSignup}
              className={`${btn} ${s.embeddedSignup ? "border border-surface-200 text-surface-700 dark:border-surface-700 dark:text-surface-200" : "bg-[#25D366] text-white hover:bg-[#1ebe5a]"}`}
            >
              <SocialIcon name="whatsapp" size={18} label="" className="rounded-[4px]" />{" "}
              {s.embeddedSignup ? "Use Meta's page instead" : "Connect WhatsApp"}
            </a>
          )}
          {s.admin?.testNumber && (
            <button
              type="button"
              onClick={() =>
                call("POST", { action: "test_number" }, "test").then(
                  (ok) => ok && toast.success("Test number connected"),
                )
              }
              disabled={!!busy}
              className={`${btn} border border-surface-200 text-surface-700 dark:border-surface-700 dark:text-surface-200`}
            >
              {busy === "test" && <Loader2 className="h-4 w-4 animate-spin" />}{" "}
              Use Meta test number (admin)
            </button>
          )}
        </div>
        {s.embeddedSignup && (
          <p className="mt-3 text-xs text-surface-500">
            You&apos;ll log in with Facebook and pick (or create) a WhatsApp
            Business account and number. A number already on the WhatsApp
            Business app can be connected too. The number mustn&apos;t be
            connected to another WhatsApp provider (like Wati or Interakt) or
            another business account: release it there first. Allow pop-ups
            for this site if nothing opens.
          </p>
        )}
        {s.hostedSignup && s.included && (
          <p className="mt-2 text-xs text-surface-500">
            On Meta&apos;s page: if Facebook asks you to log in and then shows
            your Facebook home instead of the WhatsApp steps, come back here and
            tap the button again. You&apos;re logged in now, so it goes straight
            to the steps and returns you to Duka at the end.
          </p>
        )}
        {!s.embeddedSignup && !s.admin && (
          <p className="mt-3 text-xs text-surface-500">
            Connecting your own number is opening soon.
          </p>
        )}
      </div>
    );
  }

  const digits = (c.display_phone ?? "").replace(/\D/g, "");
  const shopLink = digits
    ? `https://wa.me/${digits}?text=${encodeURIComponent("Hi")}`
    : null;
  const paused = c.status === "paused";
  const notLive = c.live === false;
  const cut = c.status === "error";

  return (
    <div className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        {title}
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-bold ${cut ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" : notLive ? "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300" : paused ? "bg-surface-100 text-surface-600 dark:bg-surface-800 dark:text-surface-300" : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"}`}
        >
          {cut ? "Disconnected" : notLive ? "Not live yet" : paused ? "Paused" : "Live"}
        </span>
      </div>

      <div className="mt-4 rounded-xl bg-surface-50 p-4 dark:bg-surface-800/60">
        <p className="text-sm font-semibold text-surface-900 dark:text-white">
          {c.display_name ?? "WhatsApp Business"}
        </p>
        <p className="text-sm text-surface-500">
          {c.display_phone ?? "Number connected"}
        </p>
        {c.businessApp && (
          <p className="mt-1 text-xs text-surface-500">
            Also on the WhatsApp Business app on your phone. When you reply to a
            customer from your phone, Duka&apos;s bot stays quiet in that chat
            for 12 hours so you don&apos;t talk over each other.
          </p>
        )}
        {c.token_source === "env_test" && (
          <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
            Meta test number: only phone numbers added in the Meta app can
            message it.
          </p>
        )}
      </div>

      {notLive && (
        <div className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
          <p className="flex gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            This number isn&apos;t live on WhatsApp yet, so shoppers who tap your
            WhatsApp link see &quot;number is not on WhatsApp&quot;. Finish setup to
            switch it on.
          </p>
          <label className="mt-3 block">
            <span className="font-semibold">
              Two-step verification PIN (only if you set one for this number)
            </span>
            <input
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="off"
              placeholder="6 digits"
              className="mt-1 block w-32 rounded-lg border border-amber-300 bg-white px-2 py-1.5 text-sm tracking-widest text-surface-900 dark:border-amber-800 dark:bg-surface-900 dark:text-white"
            />
          </label>
          <button
            type="button"
            disabled={!!busy || (pin.length > 0 && pin.length < 6)}
            onClick={async () => {
              const body = { action: "register", ...(pin.length === 6 ? { pin } : {}) };
              if (await call("POST", body, "register")) {
                setPin("");
                toast.success("Done. Send your number a 'Hi' to check it.");
              }
            }}
            className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 font-bold text-white disabled:opacity-60"
          >
            {busy === "register" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Finish setup
          </button>
        </div>
      )}

      {c.health?.account_review_status === "PENDING" && !cut && (
        <p className="mt-3 flex gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          Meta is still reviewing this WhatsApp Business account. Replies may not
          reach customers until the review is done, usually within a day. You can
          check it in WhatsApp Manager.
        </p>
      )}

      {c.reply_error && !cut && (
        <p className="mt-3 flex gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-800 dark:bg-red-950/30 dark:text-red-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            <strong>Customers aren&apos;t getting replies.</strong> {c.reply_error}
          </span>
        </p>
      )}

      {c.last_error && (
        <div className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
          <p className="flex gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{c.last_error}</span>
          </p>
          {!notLive && c.token_source === "oauth" && (
            <button
              type="button"
              disabled={!!busy}
              onClick={async () => {
                if (await call("POST", { action: "register" }, "register"))
                  toast.success("Done. Send your number a 'Hi' to check it.");
              }}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 font-bold text-white disabled:opacity-60"
            >
              {busy === "register" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Retry setup
            </button>
          )}
        </div>
      )}

      {s.stats && (
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          {[
            ["Chats", s.stats.chats],
            ["Checkouts", s.stats.carts],
            ["Orders", s.stats.orders],
          ].map(([l, n]) => (
            <div
              key={l}
              className="rounded-xl border border-surface-100 p-3 dark:border-surface-800"
            >
              <p className="text-lg font-black text-surface-900 dark:text-white">
                {Number(n).toLocaleString()}
              </p>
              <p className="text-xs text-surface-500">{l}</p>
            </div>
          ))}
        </div>
      )}

      {/* Catalog: Duka products <-> the WhatsApp shop, both ways */}
      <div className="mt-4 rounded-xl border border-surface-100 p-4 dark:border-surface-800">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-surface-900 dark:text-white">
              <ShoppingBag className="h-4 w-4" /> WhatsApp catalog
            </p>
            <p className="mt-0.5 text-xs text-surface-500">
              {c.catalog_synced_at
                ? `${c.catalog_items} product${c.catalog_items === 1 ? "" : "s"} in sync · last synced ${new Date(c.catalog_synced_at).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`
                : "Not synced yet"}
            </p>
          </div>
          <button
            type="button"
            onClick={syncNow}
            disabled={!!busy}
            className={`${btn} border border-surface-200 text-surface-700 dark:border-surface-700 dark:text-surface-200`}
          >
            {busy === "sync" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}{" "}
            Sync now
          </button>
        </div>
        <p className="mt-2 text-xs text-surface-500">
          Your products show in WhatsApp&apos;s own shop (the 🛍️ icon in your
          chat), with cart. It works both ways: products you add or edit in your
          WhatsApp catalog come into Duka too. Syncs every 30 minutes.
        </p>
        {c.catalog_error && (
          <p className="mt-2 flex gap-2 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-800 dark:bg-amber-950/30 dark:text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" /> {c.catalog_error}
          </p>
        )}
      </div>

      {shopLink && (
        <div className="mt-4">
          <p className="mb-1.5 text-sm font-medium text-surface-700 dark:text-surface-300">
            Your WhatsApp shop link: share it on Instagram, TikTok and flyers
          </p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-surface-50 px-2.5 py-2 text-xs text-surface-700 dark:bg-surface-800 dark:text-surface-300">
              {shopLink}
            </code>
            <button
              type="button"
              onClick={() =>
                navigator.clipboard
                  .writeText(shopLink)
                  .then(() => toast.success("Copied"))
              }
              className="flex shrink-0 items-center gap-1 rounded-lg border border-surface-200 px-2.5 py-2 text-xs font-semibold text-surface-700 dark:border-surface-700 dark:text-surface-200"
            >
              <Copy className="h-3.5 w-3.5" /> Copy
            </button>
          </div>
        </div>
      )}

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() =>
            call("PATCH", { status: paused ? "active" : "paused" }, "pause")
          }
          disabled={!!busy}
          className={`${btn} border border-surface-200 text-surface-700 dark:border-surface-700 dark:text-surface-200`}
        >
          {busy === "pause" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : paused ? (
            <Play className="h-4 w-4" />
          ) : (
            <Pause className="h-4 w-4" />
          )}{" "}
          {paused ? "Turn on replies" : "Pause replies"}
        </button>
        <button
          type="button"
          onClick={() =>
            confirm(
              "Disconnect WhatsApp? Shoppers' messages will stop getting replies.",
            ) && call("DELETE", undefined, "disconnect")
          }
          disabled={!!busy}
          className={`${btn} text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30`}
        >
          {busy === "disconnect" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Unplug className="h-4 w-4" />
          )}{" "}
          Disconnect
        </button>
      </div>
    </div>
  );
}
