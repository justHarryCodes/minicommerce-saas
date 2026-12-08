import { describe, expect, it } from "vitest";
import { isMediaImage, isMediaUrl, mediaJpeg, mediaPoster, mediaVariant, mediaWidthFor, widthFromTransform } from "@/lib/media";
import { cl } from "@/lib/cloudinary";
import imageLoader from "@/lib/image-loader";

const PHOTO = "https://media.dukanigeria.com/i/abc123XYZ/1600.webp";

describe("R2 media addresses", () => {
  it("recognises our photos and nothing else", () => {
    expect(isMediaUrl(PHOTO)).toBe(true);
    expect(isMediaImage(PHOTO)).toBe(true);
    expect(isMediaImage("https://media.dukanigeria.com/v/reel-1.mp4")).toBe(false);
    expect(isMediaImage("https://evil.com/i/abc123XYZ/1600.webp")).toBe(false);
    expect(isMediaUrl("http://media.dukanigeria.com/i/abc123XYZ/1600.webp")).toBe(false);
    expect(isMediaUrl(null)).toBe(false);
  });

  it("picks the smallest ready-made size that is big enough", () => {
    expect(mediaWidthFor(100)).toBe(320);
    expect(mediaWidthFor(320)).toBe(320);
    expect(mediaWidthFor(321)).toBe(640);
    expect(mediaWidthFor(1200)).toBe(1600);
    expect(mediaWidthFor(4000)).toBe(1600);
    expect(mediaVariant(PHOTO, 480)).toBe("https://media.dukanigeria.com/i/abc123XYZ/640.webp");
  });

  it("gives a JPEG copy for previews and emails", () => {
    expect(mediaJpeg(PHOTO)).toBe("https://media.dukanigeria.com/i/abc123XYZ/1200.jpg");
  });

  it("leaves other addresses alone", () => {
    const other = "https://res.cloudinary.com/demo/image/upload/v1/a.jpg";
    expect(mediaVariant(other, 320)).toBe(other);
    expect(mediaJpeg(other)).toBe(other);
  });

  it("reads widths from transform strings", () => {
    expect(widthFromTransform("f_auto,q_auto,w_480,h_480")).toBe(480);
    expect(widthFromTransform("c_fill,h_300")).toBe(300);
    expect(widthFromTransform("f_auto")).toBe(1600);
  });

  it("finds a video's poster", () => {
    expect(mediaPoster("https://media.dukanigeria.com/v/reel-42.mp4")).toBe("https://media.dukanigeria.com/v/reel-42.jpg");
    expect(mediaPoster(PHOTO)).toBeNull();
  });
});

describe("existing helpers route R2 photos to ready-made sizes", () => {
  it("cl() maps Cloudinary-style transforms", () => {
    expect(cl(PHOTO, "f_auto,q_auto,c_fill,w_480,h_480")).toBe("https://media.dukanigeria.com/i/abc123XYZ/640.webp");
    expect(cl(PHOTO, "f_jpg,w_1200")).toBe("https://media.dukanigeria.com/i/abc123XYZ/1200.jpg");
  });

  it("next/image loader picks the size", () => {
    expect(imageLoader({ src: PHOTO, width: 1080, quality: 75 })).toBe("https://media.dukanigeria.com/i/abc123XYZ/1080.webp");
  });
});
