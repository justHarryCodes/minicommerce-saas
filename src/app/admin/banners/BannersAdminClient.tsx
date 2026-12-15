"use client";

// Admin → App banners: the promotional banners in the Duka mobile app.
// Each placement shows Duka's built-in banners until it's customised here;
// "Reset to default" brings the built-in ones back. Super admins only.
import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { ArrowDown, ArrowUp, Eye, EyeOff, ImagePlus, Loader2, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { APP_SCREENS, BANNER_PLACEMENTS, isLive, type Banner, type BannerPlacement, type PlacementBanners } from "@/lib/banners-shared";

type All = Record<BannerPlacement, PlacementBanners>;
const card = "rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900";
const input = "w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white";
const label = "mb-1.5 block text-xs font-semibold text-zinc-600 dark:text-zinc-300";
const btn = "flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition disabled:opacity-50";

const CATEGORIES = [
  "Fashion and Clothing", "Shoes and Sneakers", "Bags and Accessories", "Beauty and Makeup", "Hair and Wigs", "Food and Catering",
  "Electronics and Gadgets", "Phones and Accessories", "Laptops and Computing", "Furniture and Home", "Artwork and Paintings",
  "Jewelry and Watches", "Books and Stationery",
];
const SWATCHES = ["#09090B", "#18181B", "#5D370B", "#B45309", "#F6921E", "#FBBF24", "#FFF7ED", "#1E3A8A", "#065F46", "#9D174D"];

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong");
  return data as T;
}

async function uploadImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file");
  if (file.size > 8 * 1024 * 1024) throw new Error("Image must be under 8 MB");
  const fd = new FormData();
  fd.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) throw new Error(data.error || "Upload failed");
  return data.url as string;
}

/** Same layout the app draws: artwork behind, caption on the left. */
export function BannerPreview({ b, ratio }: { b: Partial<Banner>; ratio: number }) {
  const light = (b.text_tone ?? "light") === "light";
  const ink = light ? "#fff" : "#09090B";
  const big = ratio <= 2.1;
  return (
    <div className="relative w-full overflow-hidden rounded-2xl" style={{ aspectRatio: String(ratio), background: b.bg_color || "#09090B" }}>
      {b.image_url && <img src={b.image_url} alt="" className="absolute inset-0 h-full w-full object-cover" />}
      {!!b.title && (
        <div className="absolute inset-y-0 left-0 flex w-[60%] flex-col justify-center gap-1 p-[5%]" style={{ background: `linear-gradient(90deg, ${b.bg_color}cc, ${b.bg_color}00)` }}>
          {!!b.badge && (
            <span className="w-fit rounded-md px-1.5 py-0.5 text-[9px] font-black tracking-wider" style={{ background: light ? "#F6921E" : "#09090B", color: "#fff" }}>{b.badge}</span>
          )}
          <span className={cn("font-black leading-tight", big ? "text-lg" : "text-sm")} style={{ color: ink }}>{b.title}</span>
          {!!b.subtitle && <span className={cn("leading-snug opacity-85", big ? "text-xs" : "text-[10px]")} style={{ color: ink }}>{b.subtitle}</span>}
          {!!b.cta_label && (
            <span className="mt-1 w-fit rounded-full px-3 py-1 text-[11px] font-extrabold" style={{ background: light ? "#fff" : "#09090B", color: light ? "#09090B" : "#fff" }}>{b.cta_label} →</span>
          )}
        </div>
      )}
    </div>
  );
}

const linkHint: Record<Banner["link_type"], string> = {
  none: "",
  category: "",
  store: "The store's link name, e.g. mama-put (from mama-put.dukanigeria.com)",
  product: "storeSlug/productId, e.g. mama-put/2f6c…",
  url: "https://…",
  app: "",
};

function describeLink(b: Banner): string {
  switch (b.link_type) {
    case "category": return `Category: ${b.link_value}`;
    case "store": return `Store: ${b.link_value}`;
    case "product": return `Product: ${b.link_value}`;
    case "url": return b.link_value ?? "";
    case "app": return `App: ${APP_SCREENS.find((s) => s.id === b.link_value)?.label ?? b.link_value}`;
    default: return "No link";
  }
}

export default function BannersAdminClient({ initial, canEdit }: { initial: All; canEdit: boolean }) {
  const [all, setAll] = useState<All>(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ placement: BannerPlacement; banner: Banner | null } | null>(null);

  async function run(key: string, fn: () => Promise<{ placements: All }>, ok?: string) {
    setBusy(key);
    try {
      const r = await fn();
      setAll(r.placements);
      if (ok) toast.success(ok);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(null);
    }
  }

  const reset = (placement?: BannerPlacement) => {
    const what = placement ? BANNER_PLACEMENTS.find((p) => p.id === placement)!.label : "every placement";
    if (!confirm(`Reset ${what} to Duka's default banners? Your custom banners there will be deleted.`)) return;
    run(`reset-${placement ?? "all"}`, () => api("/api/admin/banners/reset", { method: "POST", body: JSON.stringify({ placement }) }), "Back to the default banners");
  };

  const move = (placement: BannerPlacement, index: number, dir: -1 | 1) => {
    const ids = all[placement].banners.map((b) => b.id);
    const j = index + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    run(`move-${placement}`, () => api("/api/admin/banners/reorder", { method: "POST", body: JSON.stringify({ placement, ids }) }));
  };

  const toggle = (b: Banner) =>
    run(`toggle-${b.id}`, () => api(`/api/admin/banners/${b.id}`, { method: "PUT", body: JSON.stringify({ ...b, is_active: !b.is_active }) }), b.is_active ? "Hidden from the app" : "Showing in the app");

  const remove = (b: Banner) => {
    if (!confirm(`Delete "${b.title || "this banner"}"?`)) return;
    run(`del-${b.id}`, () => api(`/api/admin/banners/${b.id}`, { method: "DELETE" }), "Banner deleted");
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-zinc-900 dark:text-white">App banners</h1>
          <p className="text-sm text-zinc-500">Promote products, stores and categories in the Duka mobile app. Changes show within a few minutes.</p>
        </div>
        {canEdit && (
          <button onClick={() => reset()} disabled={!!busy} className={cn(btn, "border border-zinc-200 text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800")}>
            {busy === "reset-all" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} Reset all to default
          </button>
        )}
      </div>

      {!canEdit && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          You can view the banners. Only a super admin can change them.
        </div>
      )}

      {BANNER_PLACEMENTS.map((p) => {
        const entry = all[p.id];
        const custom = entry.source === "custom";
        return (
          <section key={p.id} className={cn(card, "p-5")}>
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-zinc-900 dark:text-white">{p.label}</h2>
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-bold", custom ? "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300")}>
                    {custom ? "Customised" : "Duka default"}
                  </span>
                </div>
                <p className="mt-0.5 text-sm text-zinc-500">{p.hint}</p>
              </div>
              {canEdit && (
                <div className="flex gap-2">
                  {custom && (
                    <button onClick={() => reset(p.id)} disabled={!!busy} className={cn(btn, "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800")}>
                      {busy === `reset-${p.id}` ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />} Reset to default
                    </button>
                  )}
                  <button onClick={() => setEditing({ placement: p.id, banner: null })} disabled={!!busy} className={cn(btn, "bg-amber-400 text-black hover:bg-amber-300")}>
                    <Plus className="h-4 w-4" /> Add banner
                  </button>
                </div>
              )}
            </div>

            {entry.banners.length === 0 ? (
              <p className="rounded-xl border border-dashed border-zinc-200 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700">No banners here: this spot is hidden in the app.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {entry.banners.map((b, i) => {
                  const live = isLive(b);
                  return (
                    <div key={b.id} className={cn("rounded-2xl border border-zinc-100 p-2 dark:border-zinc-800", !live && "opacity-60")}>
                      <BannerPreview b={b} ratio={p.ratio} />
                      <div className="flex items-center gap-2 px-1 pt-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-zinc-800 dark:text-zinc-100">{b.title || "Image banner"}</p>
                          <p className="truncate text-xs text-zinc-500">
                            {!b.is_active ? "Hidden" : !live ? "Scheduled" : "Live"} · {describeLink(b)}
                          </p>
                        </div>
                        {canEdit && (
                          <div className="flex shrink-0 items-center">
                            <IconBtn title="Move up" onClick={() => move(p.id, i, -1)} disabled={!!busy || i === 0}><ArrowUp className="h-4 w-4" /></IconBtn>
                            <IconBtn title="Move down" onClick={() => move(p.id, i, 1)} disabled={!!busy || i === entry.banners.length - 1}><ArrowDown className="h-4 w-4" /></IconBtn>
                            <IconBtn title={b.is_active ? "Hide" : "Show"} onClick={() => toggle(b)} disabled={!!busy}>{b.is_active ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}</IconBtn>
                            <IconBtn title="Edit" onClick={() => setEditing({ placement: p.id, banner: b })} disabled={!!busy}><Pencil className="h-4 w-4" /></IconBtn>
                            <IconBtn title="Delete" onClick={() => remove(b)} disabled={!!busy} danger><Trash2 className="h-4 w-4" /></IconBtn>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}

      {editing && (
        <BannerEditor
          placement={editing.placement}
          banner={editing.banner}
          onClose={() => setEditing(null)}
          onSaved={(placements) => {
            setAll(placements);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function IconBtn({ children, title, onClick, disabled, danger }: { children: React.ReactNode; title: string; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <button type="button" title={title} aria-label={title} onClick={onClick} disabled={disabled} className={cn("grid h-8 w-8 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-100 disabled:opacity-30 dark:hover:bg-zinc-800", danger && "hover:text-red-600")}>
      {children}
    </button>
  );
}

/** ISO -> value for <input type="datetime-local"> in the admin's own time. */
function toLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function BannerEditor({ placement, banner, onClose, onSaved }: { placement: BannerPlacement; banner: Banner | null; onClose: () => void; onSaved: (p: All) => void }) {
  const meta = BANNER_PLACEMENTS.find((p) => p.id === placement)!;
  const [b, setB] = useState<Partial<Banner>>(
    banner ?? { placement, badge: "", title: "", subtitle: "", cta_label: "Shop now", image_url: null, bg_color: "#09090B", text_tone: "light", link_type: "category", link_value: CATEGORIES[0], is_active: true, starts_at: null, ends_at: null },
  );
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Banner>(k: K, v: Banner[K] | null) => setB((x) => ({ ...x, [k]: v }));

  async function onFile(f: File | undefined) {
    if (!f) return;
    setUploading(true);
    try {
      set("image_url", await uploadImage(f));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function save() {
    setSaving(true);
    try {
      const body = { ...b, placement, link_value: b.link_type === "none" ? null : b.link_value };
      const r = await api<{ placements: All }>(banner ? `/api/admin/banners/${banner.id}` : "/api/admin/banners", { method: banner ? "PUT" : "POST", body: JSON.stringify(body) });
      toast.success(banner ? "Banner saved" : "Banner added");
      onSaved(r.placements);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-6" onClick={onClose}>
      <div className={cn(card, "max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-b-none p-5 sm:rounded-2xl")} onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-zinc-900 dark:text-white">{banner ? "Edit banner" : "New banner"}</h3>
            <p className="text-xs text-zinc-500">{meta.label}</p>
          </div>
          <button onClick={onClose} className="grid h-8 w-8 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Close"><X className="h-4 w-4" /></button>
        </div>

        <BannerPreview b={b} ratio={meta.ratio} />
        <p className="mt-1.5 text-xs text-zinc-500">Preview of how it looks in the app. With a title, keep the left half of your artwork plain so the text reads well. For finished artwork with its own text, leave the title empty.</p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <span className={label}>Artwork</span>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => file.current?.click()} disabled={uploading} className={cn(btn, "border border-zinc-200 text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800")}>
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} {b.image_url ? "Replace image" : "Upload image"}
              </button>
              {b.image_url && <button type="button" onClick={() => set("image_url", null)} className="text-xs font-semibold text-zinc-500 hover:text-red-600">Remove image</button>}
              <span className="text-xs text-zinc-400">Wide image, about {meta.ratio === 2 ? "1200 × 600" : "1200 × 420"} px</span>
            </div>
            <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          </div>

          <Field label="Small label (optional)"><input className={input} maxLength={24} value={b.badge ?? ""} onChange={(e) => set("badge", e.target.value.toUpperCase())} placeholder="NEW ARRIVALS" /></Field>
          <Field label="Button text"><input className={input} maxLength={24} value={b.cta_label ?? ""} onChange={(e) => set("cta_label", e.target.value)} placeholder="Shop now" /></Field>
          <Field label="Title" wide><input className={input} maxLength={60} value={b.title ?? ""} onChange={(e) => set("title", e.target.value)} placeholder="Gadgets at street-smart prices" /></Field>
          <Field label="Subtitle (optional)" wide><input className={input} maxLength={110} value={b.subtitle ?? ""} onChange={(e) => set("subtitle", e.target.value)} placeholder="Phones, audio and accessories from trusted vendors." /></Field>

          <Field label="Background colour">
            <div className="flex flex-wrap items-center gap-1.5">
              {SWATCHES.map((c) => (
                <button key={c} type="button" onClick={() => set("bg_color", c)} aria-label={c} className={cn("h-7 w-7 rounded-full border-2", b.bg_color?.toLowerCase() === c.toLowerCase() ? "border-amber-400 ring-2 ring-amber-400/30" : "border-zinc-200 dark:border-zinc-700")} style={{ background: c }} />
              ))}
              <input type="color" value={b.bg_color ?? "#09090B"} onChange={(e) => set("bg_color", e.target.value)} className="h-7 w-9 cursor-pointer rounded border border-zinc-200 bg-transparent dark:border-zinc-700" aria-label="Custom colour" />
            </div>
          </Field>
          <Field label="Text colour">
            <div className="flex gap-2">
              {(["light", "dark"] as const).map((t) => (
                <button key={t} type="button" onClick={() => set("text_tone", t)} className={cn("flex-1 rounded-xl border px-3 py-2 text-sm font-semibold", b.text_tone === t ? "border-amber-400 bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300" : "border-zinc-200 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300")}>
                  {t === "light" ? "White text" : "Dark text"}
                </button>
              ))}
            </div>
          </Field>

          <Field label="When tapped, open">
            <select className={input} value={b.link_type} onChange={(e) => { const t = e.target.value as Banner["link_type"]; setB((x) => ({ ...x, link_type: t, link_value: t === "category" ? CATEGORIES[0] : t === "app" ? APP_SCREENS[0].id : "" })); }}>
              <option value="app">A screen in the app</option>
              <option value="category">A category</option>
              <option value="store">A store</option>
              <option value="product">A product</option>
              <option value="url">A web link</option>
              <option value="none">Nothing</option>
            </select>
          </Field>
          {b.link_type !== "none" && (
            <Field label={b.link_type === "app" ? "Screen" : b.link_type === "category" ? "Category" : b.link_type === "store" ? "Store" : b.link_type === "product" ? "Product" : "Link"}>
              {b.link_type === "app" ? (
                <select className={input} value={b.link_value ?? APP_SCREENS[0].id} onChange={(e) => set("link_value", e.target.value)}>
                  {APP_SCREENS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              ) : b.link_type === "category" ? (
                <select className={input} value={b.link_value ?? ""} onChange={(e) => set("link_value", e.target.value)}>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              ) : (
                <input className={input} value={b.link_value ?? ""} onChange={(e) => set("link_value", e.target.value.trim())} placeholder={linkHint[b.link_type ?? "none"]} />
              )}
            </Field>
          )}

          <Field label="Starts (optional)"><input type="datetime-local" className={input} value={toLocal(b.starts_at ?? null)} onChange={(e) => set("starts_at", e.target.value ? new Date(e.target.value).toISOString() : null)} /></Field>
          <Field label="Ends (optional)"><input type="datetime-local" className={input} value={toLocal(b.ends_at ?? null)} onChange={(e) => set("ends_at", e.target.value ? new Date(e.target.value).toISOString() : null)} /></Field>

          <label className="flex items-center gap-2 text-sm font-semibold text-zinc-700 dark:text-zinc-200 sm:col-span-2">
            <input type="checkbox" checked={!!b.is_active} onChange={(e) => set("is_active", e.target.checked)} className="h-4 w-4 accent-amber-500" /> Show in the app
          </label>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onClose} className={cn(btn, "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800")}>Cancel</button>
          <button onClick={save} disabled={saving || uploading} className={cn(btn, "bg-amber-400 px-5 text-black hover:bg-amber-300")}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />} {banner ? "Save" : "Add banner"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label: l, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <label className={cn("block", wide && "sm:col-span-2")}>
      <span className={label}>{l}</span>
      {children}
    </label>
  );
}
