// Where each platform draws its own buttons and captions over a vertical
// video. Words and buttons must stay clear of those areas, or they get
// covered. Pure (it takes a measure), so tests check every scene in node.

import type { Measure } from "../layout";
import { boxOf } from "../render";
import type { Scene } from "../types";

export interface SafeZone {
  /** Share of the height covered at the top and bottom */
  top: number;
  bottom: number;
  /** Share of the width covered by the like/comment/share rail */
  right: number;
}

/** The strictest of Reels, TikTok and Shorts for 9:16; feed videos have no overlay */
export const SAFE: Record<"tall" | "other", SafeZone> = {
  tall: { top: 0.04, bottom: 0.2, right: 0.12 },
  other: { top: 0, bottom: 0, right: 0 },
};

export const zoneFor = (width: number, height: number): SafeZone => (height / width > 1.55 ? SAFE.tall : SAFE.other);

/** The words and buttons in a scene that fall into the covered areas (empty when it's safe) */
export function unsafeText(scene: Scene, width: number, height: number, measure: Measure): string[] {
  const z = zoneFor(width, height);
  const out: string[] = [];
  for (const el of scene.elements) {
    if (el.type !== "text" && el.type !== "pill") continue;
    const b = boxOf(el, measure);
    const bottom = b.y + b.h;
    if (bottom > height * (1 - z.bottom) || b.y < height * z.top) out.push(el.text);
    // The side rail only matters for text that actually reaches it
    else if (z.right && el.type === "pill" && b.x + b.w > width * (1 - z.right)) out.push(el.text);
  }
  return out;
}
