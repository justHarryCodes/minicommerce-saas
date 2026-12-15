// Browser-only exports: PNG posters (one per scene for carousels) and
// MP4 animations encoded on the device with WebCodecs (via mediabunny).
// Falls back to WebM (VP9) where the browser can't encode H.264. A voice
// track (an AudioBuffer from ElevenLabs or an upload) is mixed in when given.

import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, QUALITY_HIGH, WebMOutputFormat, canEncodeAudio, canEncodeVideo } from "mediabunny";
import { loadAssets } from "./assets";
import { drawFrame } from "./render";
import { FPS, totalDuration, type Design } from "./types";

function canvasFor(design: Design) {
  const canvas = document.createElement("canvas");
  canvas.width = design.width;
  canvas.height = design.height;
  return canvas;
}

/** The settled poster for one scene, as a PNG. */
export async function exportPng(design: Design, scene = 0): Promise<Blob> {
  const assets = await loadAssets(design);
  const canvas = canvasFor(design);
  drawFrame(canvas.getContext("2d")!, design, assets, 0, { still: true, scene });
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not create the image"))), "image/png"));
}

export interface VideoResult {
  blob: Blob;
  ext: "mp4" | "webm";
}

/**
 * Renders every frame and encodes it. `onProgress` gets 0–1. Abort with the
 * signal to stop early (nothing is saved).
 */
/** The first `seconds` of a buffer (so the audio never outlasts the video) */
function trimAudio(buf: AudioBuffer, seconds: number): AudioBuffer {
  const frames = Math.min(buf.length, Math.ceil(seconds * buf.sampleRate));
  if (frames >= buf.length) return buf;
  const out = new AudioBuffer({ length: frames, numberOfChannels: buf.numberOfChannels, sampleRate: buf.sampleRate });
  for (let ch = 0; ch < buf.numberOfChannels; ch++) out.copyToChannel(buf.getChannelData(ch).subarray(0, frames), ch);
  return out;
}

/** Decodes an MP3/WAV/M4A file (or bytes) into an AudioBuffer */
export async function decodeAudio(data: ArrayBuffer): Promise<AudioBuffer> {
  const ctx = new AudioContext();
  try {
    return await ctx.decodeAudioData(data);
  } finally {
    void ctx.close();
  }
}

export async function exportVideo(design: Design, onProgress: (p: number) => void, signal?: AbortSignal, audio?: AudioBuffer | null): Promise<VideoResult> {
  if (typeof VideoEncoder === "undefined") throw new Error("This browser can't make videos. Use Chrome, Edge or a recent Safari.");
  const assets = await loadAssets(design);
  const canvas = canvasFor(design);
  const ctx = canvas.getContext("2d")!;

  const size = { width: design.width, height: design.height };
  const audioSpec = audio ? { numberOfChannels: audio.numberOfChannels, sampleRate: audio.sampleRate } : null;
  // MP4 (H.264 + AAC) is what Instagram, TikTok and X like best. Some browsers
  // (Chromium on Linux, for one) can make H.264 but not AAC: with a voice-over
  // those fall back to WebM (VP9 + Opus) rather than failing.
  const mp4 = (await canEncodeVideo("avc", size)) && (!audioSpec || (await canEncodeAudio("aac", audioSpec)));
  const webm = !mp4 && (await canEncodeVideo("vp9", size)) && (!audioSpec || (await canEncodeAudio("opus", audioSpec)));
  if (!mp4 && !webm) {
    throw new Error(audioSpec ? "This browser can't add the voice-over to a video. Try Chrome or Edge." : "This browser can't encode video at this size. Try Chrome or Edge.");
  }

  const target = new BufferTarget();
  const output = new Output({ format: mp4 ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(), target });
  const source = new CanvasSource(canvas, { codec: mp4 ? "avc" : "vp9", bitrate: QUALITY_HIGH, keyFrameInterval: 2 });
  output.addVideoTrack(source, { frameRate: FPS });
  let audioSource: AudioBufferSource | null = null;
  if (audio) {
    audioSource = new AudioBufferSource({ codec: mp4 ? "aac" : "opus", bitrate: QUALITY_HIGH });
    output.addAudioTrack(audioSource);
  }
  await output.start();

  const frames = Math.ceil(totalDuration(design) * FPS);
  try {
    if (audio && audioSource) {
      await audioSource.add(trimAudio(audio, totalDuration(design)));
      audioSource.close();
    }
    for (let f = 0; f < frames; f++) {
      if (signal?.aborted) throw new DOMException("Export cancelled", "AbortError");
      const t = f / FPS;
      drawFrame(ctx, design, assets, t);
      await source.add(t, 1 / FPS);
      if (f % 10 === 0) onProgress(f / frames);
    }
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  }
  onProgress(1);
  return { blob: new Blob([target.buffer!], { type: mp4 ? "video/mp4" : "video/webm" }), ext: mp4 ? "mp4" : "webm" };
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
