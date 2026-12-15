"use client";

// Settings -> Location: where the store is and how far it delivers, so the
// Duka app can show it to shoppers nearby ("Stores near you"). Shoppers see
// the area and a rounded distance only, never the pin or an address.
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { AlertTriangle, CheckCircle2, Crosshair, Loader2, MapPin, X } from "lucide-react";
import { NG_STATES, stateLabel } from "@/lib/nigeria";
import type { DeliveryReach, StoreLocation } from "@/lib/store-location";

const input = "w-full rounded-xl border border-surface-200 dark:border-surface-700 bg-white dark:bg-surface-950 px-3 py-2 text-sm text-surface-900 dark:text-white outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20";
const label = "mb-1.5 block text-sm font-medium text-surface-700 dark:text-surface-300";

const REACH: { id: DeliveryReach; title: string; hint: string }[] = [
  { id: "area", title: "My area only", hint: "Nearby customers, e.g. food or same-day delivery" },
  { id: "state", title: "Across my state", hint: "Anywhere in your state" },
  { id: "states", title: "Selected states", hint: "Your state plus the ones you pick" },
  { id: "nationwide", title: "Nationwide", hint: "You ship anywhere in Nigeria" },
];

export default function StoreLocationSettings({ storeId }: { storeId: string }) {
  const [loc, setLoc] = useState<StoreLocation | null>(null);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    fetch(`/api/stores/${storeId}/location`)
      .then((r) => r.json())
      .then((d) => setLoc(d.location ?? null))
      .catch(() => setLoc({ state: null, area: null, lat: null, lng: null, reach: "state", states: [], source: null }));
  }, [storeId]);

  const set = <K extends keyof StoreLocation>(k: K, v: StoreLocation[K]) => setLoc((l) => (l ? { ...l, [k]: v } : l));

  function usePin() {
    if (!navigator.geolocation) return toast.error("Your browser can't share location");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false);
        const { latitude, longitude } = p.coords;
        if (latitude < 4 || latitude > 14 || longitude < 2.5 || longitude > 15) return toast.error("That location is outside Nigeria");
        setLoc((l) => (l ? { ...l, lat: Math.round(latitude * 1e5) / 1e5, lng: Math.round(longitude * 1e5) / 1e5 } : l));
        toast.success("Pin set. Save to keep it.");
      },
      () => {
        setLocating(false);
        toast.error("Couldn't get your location. Allow location access and try again.");
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  async function save() {
    if (!loc) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/stores/${storeId}/location`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: loc.state, area: loc.area ?? "", lat: loc.lat, lng: loc.lng, reach: loc.reach, states: loc.states }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't save");
      setLoc(data.location);
      toast.success("Location saved. Shoppers nearby will find you in the Duka app.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="bg-white dark:bg-surface-900 rounded-2xl border border-surface-100 dark:border-surface-800 p-6 space-y-5">
      <div>
        <h2 className="font-bold text-surface-900 dark:text-white flex items-center gap-2">
          <MapPin className="w-4 h-4" /> Location
        </h2>
        <p className="text-sm text-surface-500 dark:text-surface-400 mt-1">
          Get found by shoppers near you in the Duka app. They see your area and roughly how far you are, never your address.
        </p>
      </div>

      {!loc ? (
        <div className="flex items-center gap-2 text-sm text-surface-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>
      ) : (
        <>
          {loc.source !== "vendor" && (
            <div className="flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {loc.state
                  ? <>We guessed <strong>{stateLabel(loc.state)}</strong> from your orders. Confirm it and add your area so nearby shoppers can find you.</>
                  : <>Add your location so nearby shoppers can find you in the Duka app.</>}
              </span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className={label}>State</span>
              <select className={input} value={loc.state ?? ""} onChange={(e) => set("state", (e.target.value || null) as StoreLocation["state"])}>
                <option value="">Choose your state</option>
                {NG_STATES.map((s) => <option key={s} value={s}>{stateLabel(s)}</option>)}
              </select>
            </label>
            <label className="block">
              <span className={label}>Area or city</span>
              <input className={input} maxLength={80} value={loc.area ?? ""} onChange={(e) => set("area", e.target.value)} placeholder="e.g. Ikeja, Wuse 2, GRA Phase 2" />
            </label>
          </div>

          <div className="rounded-xl bg-surface-50 dark:bg-surface-800/50 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-surface-900 dark:text-white">Map pin (recommended)</p>
                <p className="text-xs text-surface-500 dark:text-surface-400">
                  {loc.lat != null
                    ? <span className="inline-flex items-center gap-1 text-green-700 dark:text-green-400"><CheckCircle2 className="h-3.5 w-3.5" /> Pin set. Shoppers see &ldquo;about 3 km away&rdquo;, never the pin.</span>
                    : "Lets the app show how far you are. Do this from your shop or where you send orders from."}
                </p>
              </div>
              <button type="button" onClick={usePin} disabled={locating} className="flex items-center gap-1.5 rounded-xl border border-surface-200 px-3 py-2 text-sm font-semibold text-surface-700 hover:bg-white dark:border-surface-700 dark:text-surface-200 dark:hover:bg-surface-800">
                {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crosshair className="h-4 w-4" />} {loc.lat != null ? "Update pin" : "Use my current location"}
              </button>
              {loc.lat != null && (
                <button type="button" onClick={() => setLoc({ ...loc, lat: null, lng: null })} className="flex items-center gap-1 text-xs font-semibold text-surface-500 hover:text-red-600">
                  <X className="h-3.5 w-3.5" /> Remove pin
                </button>
              )}
            </div>
          </div>

          <div>
            <span className={label}>Where do you deliver?</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {REACH.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => set("reach", r.id)}
                  className={`rounded-xl border p-3 text-left transition ${loc.reach === r.id ? "border-amber-400 bg-amber-50 dark:bg-amber-500/10" : "border-surface-200 hover:border-surface-300 dark:border-surface-700"}`}
                >
                  <p className="text-sm font-semibold text-surface-900 dark:text-white">{r.title}</p>
                  <p className="text-xs text-surface-500 dark:text-surface-400">{r.hint}</p>
                </button>
              ))}
            </div>
            {loc.reach === "states" && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {NG_STATES.filter((s) => s !== loc.state).map((s) => {
                  const on = loc.states.includes(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => set("states", on ? loc.states.filter((x) => x !== s) : [...loc.states, s])}
                      className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${on ? "border-amber-400 bg-amber-400 text-black" : "border-surface-200 text-surface-600 dark:border-surface-700 dark:text-surface-300"}`}
                    >
                      {stateLabel(s)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button type="button" onClick={save} disabled={saving || !loc.state} className="flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-black hover:bg-amber-300 disabled:opacity-50">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} {loc.source === "vendor" ? "Save location" : "Confirm location"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
