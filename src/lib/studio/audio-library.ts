// The Studio's sound library (server only): every voice line and sound
// effect made with ElevenLabs is saved here the first time, keyed on exactly
// what made it (voice, model, settings and words, or the effect's prompt).
// Asking again for the same line, in any video, plays the saved clip: no
// second ElevenLabs call, no extra credits, and the exact same read.

import { createHash } from "node:crypto";
import { query, queryOne } from "@/lib/db";
import { BRAND_VOICE, type SfxSpec } from "./brand-voice";

export interface Clip {
  id: string;
  kind: "voice" | "sfx";
  label: string;
  audio: Buffer;
  alignment: unknown;
  seconds: number | null;
}

export interface ClipInfo {
  id: string;
  kind: "voice" | "sfx";
  label: string;
  seconds: number | null;
  uses: number;
  createdAt: string;
}

let ready = false;
async function ensureTable() {
  if (ready) return;
  await query(`
    CREATE TABLE IF NOT EXISTS studio_audio (
      id           TEXT        PRIMARY KEY,
      kind         TEXT        NOT NULL,
      label        TEXT        NOT NULL,
      audio        BYTEA       NOT NULL,
      mime         TEXT        NOT NULL DEFAULT 'audio/mpeg',
      alignment    JSONB,
      seconds      REAL,
      uses         INTEGER     NOT NULL DEFAULT 0,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_used_at TIMESTAMPTZ
    )
  `);
  await query(`CREATE INDEX IF NOT EXISTS studio_audio_kind_idx ON studio_audio (kind, last_used_at DESC)`);
  ready = true;
}

const hash = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 40);

/** The library key for a line in the brand voice */
export const voiceClipId = (text: string) =>
  `v_${hash(["voice", BRAND_VOICE.id, BRAND_VOICE.model, JSON.stringify(BRAND_VOICE.settings), BRAND_VOICE.seed, text].join("|"))}`;

/** The library key for a sound effect (a new prompt makes a new sound) */
export const sfxClipId = (s: SfxSpec) => `s_${s.id}_${hash(["sfx", s.prompt, s.seconds].join("|"))}`;

export async function getClip(id: string): Promise<Clip | null> {
  await ensureTable();
  const row = await queryOne<{ id: string; kind: "voice" | "sfx"; label: string; audio: Buffer; alignment: unknown; seconds: number | null }>(
    `UPDATE studio_audio SET uses = uses + 1, last_used_at = NOW() WHERE id = $1 RETURNING id, kind, label, audio, alignment, seconds`,
    [id],
  );
  return row ?? null;
}

export async function hasClips(ids: string[]): Promise<Set<string>> {
  await ensureTable();
  if (!ids.length) return new Set();
  const rows = await query<{ id: string }>(`SELECT id FROM studio_audio WHERE id = ANY($1)`, [ids]);
  return new Set(rows.map((r) => r.id));
}

export async function saveClip(c: Clip): Promise<void> {
  await ensureTable();
  await query(
    `INSERT INTO studio_audio (id, kind, label, audio, alignment, seconds, uses, last_used_at)
     VALUES ($1, $2, $3, $4, $5, $6, 1, NOW())
     ON CONFLICT (id) DO NOTHING`,
    [c.id, c.kind, c.label.slice(0, 500), c.audio, c.alignment == null ? null : JSON.stringify(c.alignment), c.seconds],
  );
}

export async function listClips(kind?: "voice" | "sfx", limit = 200): Promise<ClipInfo[]> {
  await ensureTable();
  const rows = await query<{ id: string; kind: "voice" | "sfx"; label: string; seconds: number | null; uses: number; created_at: Date }>(
    `SELECT id, kind, label, seconds, uses, created_at FROM studio_audio ${kind ? "WHERE kind = $2" : ""} ORDER BY last_used_at DESC NULLS LAST LIMIT $1`,
    kind ? [limit, kind] : [limit],
  );
  return rows.map((r) => ({ id: r.id, kind: r.kind, label: r.label, seconds: r.seconds, uses: r.uses, createdAt: new Date(r.created_at).toISOString() }));
}
