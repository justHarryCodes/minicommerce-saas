// Browser-only: loads the fonts, photos, logo and QR codes a design needs
// before it's drawn. Loaded assets are cached for the session.

import QRCode from "qrcode";
import { LOGO_SRC, qrKey, type Assets } from "./render";
import type { Design } from "./types";

const cache: Assets = new Map();
const pending = new Map<string, Promise<void>>();
let fonts: Promise<void> | null = null;

/** Studio fonts: Sora for display, Plus Jakarta Sans for body text. */
export function ensureFonts(): Promise<void> {
  if (!fonts) {
    const faces = [
      new FontFace("StudioDisplay", "url(/studio/fonts/sora.woff2)", { weight: "100 800" }),
      new FontFace("StudioBody", "url(/studio/fonts/jakarta-500.ttf)", { weight: "500 600" }),
      new FontFace("StudioBody", "url(/studio/fonts/jakarta-800.ttf)", { weight: "700 800" }),
    ];
    fonts = Promise.all(
      faces.map((f) =>
        f.load().then(
          (loaded) => void document.fonts.add(loaded),
          () => undefined, // fall back to system fonts rather than fail
        ),
      ),
    ).then(() => undefined);
  }
  return fonts;
}

function loadImage(src: string): Promise<void> {
  if (cache.has(src)) return Promise.resolve();
  let p = pending.get(src);
  if (!p) {
    p = new Promise<void>((resolve) => {
      const img = new Image();
      // Remote photos must allow CORS, or the canvas can't be exported
      if (/^https?:/.test(src)) img.crossOrigin = "anonymous";
      img.onload = () => {
        cache.set(src, img);
        resolve();
      };
      img.onerror = () => resolve(); // drawn as a grey placeholder
      img.src = src;
    });
    pending.set(src, p);
  }
  return p;
}

async function loadQr(data: string, dark: string, light: string) {
  const key = qrKey(data, dark, light);
  if (cache.has(key)) return;
  const url = await QRCode.toDataURL(data, { margin: 0, width: 600, errorCorrectionLevel: "M", color: { dark, light } });
  await new Promise<void>((resolve) => {
    const img = new Image();
    img.onload = () => {
      cache.set(key, img);
      resolve();
    };
    img.onerror = () => resolve();
    img.src = url;
  });
}

/** Everything the design draws, loaded. Returns the shared cache. */
export async function loadAssets(design: Design): Promise<Assets> {
  const jobs: Promise<unknown>[] = [ensureFonts()];
  for (const scene of design.scenes) {
    if (scene.bg.photo) jobs.push(loadImage(scene.bg.photo));
    for (const el of scene.elements) {
      if (el.type === "image") {
        jobs.push(loadImage(el.src));
        for (const it of el.screen?.phone.items ?? []) if (it.img) jobs.push(loadImage(it.img));
      }
      if (el.type === "product" && el.src) jobs.push(loadImage(el.src));
      if (el.type === "phone") for (const it of el.items ?? []) if (it.img) jobs.push(loadImage(it.img));
      if (el.type === "logo") jobs.push(loadImage(LOGO_SRC));
      if (el.type === "qr") jobs.push(loadQr(el.data, el.dark, el.light));
    }
  }
  await Promise.all(jobs);
  return cache;
}

/** A canvas measure that matches the renderer (for templates). */
export function canvasMeasure() {
  const ctx = document.createElement("canvas").getContext("2d")!;
  return (text: string, font: string, tracking = 0) => {
    ctx.font = font;
    (ctx as unknown as { letterSpacing: string }).letterSpacing = `${tracking}px`;
    return ctx.measureText(text).width;
  };
}
