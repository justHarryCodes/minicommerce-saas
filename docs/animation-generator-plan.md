# Duka Studio: animation generator (Reels, Shorts, TikTok and YouTube)

Status: plan, not built yet. Written 2026-12-15.

## 1. Goal

A "Video generator" tab in `/admin/studio` that works like the poster generator:
pick a video format and a category, get a grid of ready-made videos, re-roll any
part (script, look, music, voice), and export MP4s. It should make thousands of
different videos, all on-brand (orange on white, black accents) and all truthful
to Duka (DUKA_FACTS in `copy.ts`): no invented stats, testimonials or discounts.

Outputs:

| Output | Size | Length | Notes |
|---|---|---|---|
| Reel / TikTok / Status / Shorts | 1080×1920 (9:16) | 7–60 s | Keep text out of the platform's UI areas |
| Square video for the feed | 1080×1080 | 7–60 s | Instagram and Facebook feed |
| YouTube video | 1920×1080 (16:9) | 1–5 min | Chapters, intro and outro, thumbnail |
| YouTube thumbnail | 1280×720 PNG | | Built from the video's hook |
| Upload pack | text files | | Title, description, hashtags, chapters, SRT captions |

## 2. What we already have (reuse, don't rebuild)

| Piece | Where | What it gives us |
|---|---|---|
| Scene-based animation model | `types.ts` (Design, Scene, Motion, Transition) | Scenes play in order, each element has an entrance and an idle loop, 7 transitions |
| One renderer for everything | `render.ts` `drawFrame`, `pro-render.ts` | Preview, PNG and every MP4 frame match exactly |
| MP4 export in the browser | `export.ts` (mediabunny, WebCodecs) | H.264 MP4, WebM fallback, mixes in a voice track |
| Voice-over | `voice.ts`, `/api/admin/studio/voice` | ElevenLabs with timestamps, so scenes start when their line is spoken; script and SRT export |
| Burned-in captions | `render.ts` `captionChunks` | A few words at a time, with a highlight |
| Content bank | `posts.ts` (292 posts, 19 categories), `copy.ts`, `ideas.ts` | The words for every video |
| App-ad layouts and props | `pro-layouts.ts`, `generator.ts` | Phones with live Duka screens, dashboard, people, 3D props, badges, all with `k.animated` motion already wired |
| Seeded variety | `generator.ts` (mulberry32, GenChoice, reroll) | Same seed gives the same video, and each part can be re-rolled on its own |
| AI writing | `/api/admin/studio/write` | Fresh copy within the content rules |

So the work is mostly new layers on top: a script layer, a shot layer, audio, and
long-form support.

## 3. Architecture

```
 Video format ("recipe")      e.g. Hook → 3 tips → CTA, 30 s, 9:16
        │
        ▼
 Script builder  ──────────── posts.ts / ideas.ts / AI writer
   Beats: hook, point, demo step, proof, CTA (text + voice line + shot hint)
        │
        ▼
 Shot builder  ────────────── pro layouts + new video-only shots
   Beat → Scene: layout, motion, camera move, transition, phone flow
        │
        ▼
 Timeline  ────────────────── voice timestamps or music beats
   Scene lengths, transitions, caption timing, safe zones
        │
        ▼
 Design (scenes)  ──┬──> drawFrame preview (canvas, real time)
                    ├──> MP4 export (mediabunny) + audio mix
                    └──> thumbnail PNG + upload pack (title, tags, chapters, SRT)
```

### New modules (`src/lib/studio/video/`)

| File | Job |
|---|---|
| `recipes.ts` | Video formats: their beats, length, aspect, pacing and music mood (see section 4) |
| `script.ts` | `buildScript(recipe, category, seed)` → Beat[]: picks posts and ideas that fit each beat, writes the voice line, and checks the content rules |
| `shots.ts` | `shotFor(beat, kit)` → Scene: chooses a layout or a video shot, adds motion, an exit and a camera move |
| `interactions.ts` | Things that happen inside a phone: tap ripples, a cursor, scrolling, screen-to-screen flows (store → product → cart → paid) |
| `timeline.ts` | Fits scene lengths to the voice timestamps, or to the music's beats when there's no voice; places transitions; keeps captions in sync |
| `audio.ts` | Music library metadata (mood, BPM, length), sound-effect cues (whoosh, pop, "ka-ching" on payment), mixing with ducking under the voice (OfflineAudioContext) |
| `safezones.ts` | Areas each platform covers with its own UI (Reels and TikTok: bottom and right rail; Shorts: bottom), checked by tests |
| `thumbnail.ts` | YouTube thumbnail: big hook words, a person or phone, brand colours |
| `pack.ts` | Title, description, hashtags, YouTube chapters and SRT, from the script (extends `social.ts`) |
| `generator.ts` | `generateVideoBatch(format, category, seed, n)` → VideoChoice[], `renderVideo(choice)` → Design, `rerollVideo(choice, part)`, `videoVariety()` |

UI: `src/app/admin/studio/VideoClient.tsx`, a new tab next to the poster generator.

### Data model changes (`types.ts`)

All of these are optional additions, so existing posters and animations keep working:

- `Scene.camera?`: a slow push-in, pan or tilt across the whole scene, for a "filmed" feel.
- `Motion.exit?` and `Motion.out?`: elements leave before the next scene, instead of only entering.
- `Motion.keys?`: simple keyframes, so an element can move after it lands (a card slides up, a counter ticks).
- `PhoneEl.flow?`: a list of `{ screen, at }`, so one phone moves through several screens within a scene. Plus `taps?` for tap ripples.
- `Design.audio?`: `{ music?: { src, gain, start }, sfx?: { src, at }[] }`.
- `MAX_SECONDS` becomes per format: 60 s for short-form, 300 s for YouTube.

## 4. Video formats (recipes)

Short-form (9:16 and square):

| Format | Beats | Length |
|---|---|---|
| Hook + 3 tips | hook, tip, tip, tip, CTA | 20–30 s |
| Problem → Duka | relatable problem, the old way, the Duka way, CTA | 15–25 s |
| Feature demo | hook, 3–4 app steps inside a phone, result, CTA | 20–40 s |
| How-to | "How to X on Duka", steps, done, CTA | 30–45 s |
| Myth vs fact | myth, fact, myth, fact, CTA | 20–30 s |
| Before / after | before, after, CTA | 10–15 s |
| Countdown list | "5 ways to…", 5 → 1, CTA | 30–45 s |
| Quick promo | hook, offer (Free, Pro or Business), CTA | 7–12 s |
| Vendor life | relatable moment, punchline, Duka fix | 10–20 s |
| Question | engagement question, options, "tell us in the comments" | 8–12 s |

YouTube (16:9):

| Format | Structure | Length |
|---|---|---|
| Explainer | intro bumper, 3–5 chapters (each a mini how-to or lesson), recap, outro with CTA | 2–5 min |
| Tutorial | intro, a step-by-step walkthrough with the dashboard and phone, recap | 2–4 min |
| Business lesson | intro, lesson chapters from Business education or Entrepreneurship, Duka tie-in, outro | 2–4 min |
| Shorts | any short-form format at 9:16, under 60 s | |

## 5. New video-only shots

Beyond reusing the poster layouts as animated scenes:

1. **Kinetic type.** Hooks as big words that slam in one at a time, with the key word on an orange pill.
2. **Phone demo.** A phone that taps, scrolls and moves through screens (add product → publish → share link). A cursor or finger shows the taps.
3. **Dashboard demo.** The laptop dashboard with numbers counting up and new orders sliding into the list.
4. **Notification storm.** Order and payment cards stacking up around a phone.
5. **Prop burst.** The 3D props pop out of the phone and float.
6. **Person reveal.** A cut-out person slides in, with cards appearing beside them.
7. **Split before/after.** A wipe between the old way and the Duka way.
8. **Countdown number.** A huge number flips, with the point beside it.
9. **Intro and outro bumpers** (YouTube). Logo build, a "Subscribe" end card, and "Start free at dukanigeria.com".

## 6. Audio

- **Voice:** reuse the ElevenLabs route. Short-form needs one call per video. YouTube needs a call per chapter (the route allows 4,000 characters per call), joined in order. Without voice, scenes follow the music instead.
- **Music:** a small library of licensed, royalty-free tracks in `/public/studio/music/`, tagged with mood and BPM. Scene cuts land on beats. The music is turned down under the voice.
- **Sound effects:** whoosh on transitions, pop on stickers, "ka-ching" on payment cards, a tap sound on taps.
- **Mixing:** an OfflineAudioContext renders voice, music and effects into one AudioBuffer, which the existing export already accepts.

## 7. Variety (10,000+ videos)

videos ≈ formats × posts that fit each beat × shot choices per beat × palettes × music tracks.
For example: 10 short formats, about 20 posts per category for each beat, 3 shot
choices per beat, 11 palettes and 8 tracks give far more than 10,000 per format.
A `videoVariety()` test keeps it above 10,000, just like `posterVariety()`.

## 8. Export and performance

- Short-form: same as now, rendered in the browser. A 30 s Reel is 900 frames, which takes about 15–60 s on a laptop.
- YouTube: a 5-minute 1080p video is 9,000 frames, roughly 3–10 minutes in the browser. That's workable for one at a time, with a progress bar and a cancel button. Frames already stream into the encoder, so memory stays flat.
- Batch export: a queue that renders videos one after another and saves each MP4 as it finishes. Packing several videos into a ZIP would hold them all in memory.
- Later, if needed: a render worker (headless Chrome running the same renderer) for overnight batches and scheduled posting. Because the renderer is shared, the output would match the browser exactly.

## 9. Tests (node, like the poster generator)

- The same seed gives the same script and the same Design.
- Every recipe produces scenes whose lengths add up to the target, within the format's limit.
- Voice timing: each scene is at least as long as its spoken line.
- Safe zones: at the settled frame of every scene, headline and CTA text sits outside the platform's UI areas.
- The content rules (no fake numbers or discounts) also apply to scripts and voice lines.
- Every image, music and sound-effect path exists in `/public`.
- `videoVariety()` ≥ 10,000.
- YouTube chapters' timestamps match the scene times.

## 10. Build phases

| Phase | Scope | Result |
|---|---|---|
| 1. Short-form MVP | recipes (5 short formats), script builder, shots from existing layouts with exits and camera moves, timeline, captions, optional voice, Video tab with previews, MP4 export, variety test | Endless Reels and Shorts from the content bank |
| 2. Motion and audio | phone flows and taps, kinetic type, dashboard counters, notification storm, prop burst; music library, sound effects, beat-synced cuts, mixing | Videos that feel edited rather than like animated slides |
| 3. YouTube | 16:9 recipes, chapters, intro and outro bumpers, per-chapter voice, 5-minute limit, thumbnails, upload pack | Ready-to-upload YouTube videos |
| 4. Scale (optional) | batch queue, render worker, scheduled posting | Hands-off production |

## 11. Risks and decisions

- **Music licensing.** Use tracks we have a licence for (a royalty-free library subscription, or commissioned music). Never use popular songs: platforms mute or block them.
- **ElevenLabs cost and limits.** Voice is optional per video. The voice route allows 30 calls an hour, and a YouTube video takes several calls.
- **Browser performance.** Long videos are slow on low-end machines. Phase 4's worker removes the limit if needed.
- **Stock-photo rights.** The cut-out people are stock images. Confirm the licence covers video ads.
- **Truthfulness.** Scripts are built from the checked post bank. AI-written scripts go through the same rules and tests.

Open questions:

1. How long should YouTube videos be: up to 5 minutes (browser export is fine), or 10 minutes or more (that needs the render worker sooner)?
2. Do we have, or will we buy, a royalty-free music library?
3. Should voice-over be on by default, or opt-in per video (it costs ElevenLabs credits)?
