"use client";

import { useState } from "react";
import { Clapperboard, LayoutGrid, PenTool } from "lucide-react";
import GeneratorClient from "./GeneratorClient";
import StudioClient from "./StudioClient";
import VideoClient from "./VideoClient";

// Three ways to make content: the poster generator (endless ready-made
// posters by category), the video generator (endless short videos) and the
// Studio editor (templates, animations and voice-over Reels).

const TABS = [
  { id: "generator", name: "Poster generator", hint: "Endless posters by category", icon: LayoutGrid },
  { id: "video", name: "Video generator", hint: "Reels, TikTok & Shorts", icon: Clapperboard },
  { id: "editor", name: "Studio editor", hint: "Templates, Reels & voice-over", icon: PenTool },
] as const;

export default function StudioTabs() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("generator");
  return (
    <div className="space-y-4">
      <div role="tablist" className="inline-flex flex-wrap gap-1 rounded-xl border p-1" style={{ borderColor: "var(--border)", background: "var(--bg)" }}>
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-bold transition-colors ${tab === t.id ? "bg-amber-500 text-black" : "hover:bg-zinc-100 dark:hover:bg-zinc-800"}`}
            style={tab === t.id ? undefined : { color: "var(--text-primary)" }}
          >
            <t.icon className="h-4 w-4" />
            <span>
              {t.name}
              <span className={`block text-[11px] font-medium ${tab === t.id ? "text-black/70" : ""}`} style={tab === t.id ? undefined : { color: "var(--text-muted)" }}>
                {t.hint}
              </span>
            </span>
          </button>
        ))}
      </div>
      {tab === "generator" ? <GeneratorClient /> : tab === "video" ? <VideoClient /> : <StudioClient />}
    </div>
  );
}
