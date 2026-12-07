/**
 * Browser-side image pipeline for the admin image editor: crop (from
 * react-easy-crop's pixel area), rotate, flip, resize and re-encode before
 * upload — so large photos are never uploaded at full camera size.
 */

export type OutputFormat = "image/webp" | "image/jpeg" | "image/png";

export const EDITABLE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export interface PixelArea {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface EditSettings {
  area: PixelArea;
  rotation: number;
  flipH: boolean;
  flipV: boolean;
  /** Longest side limit in px; 0 keeps the cropped size. */
  maxSide: number;
  format: OutputFormat;
  /** 0.4 – 1, ignored for PNG. */
  quality: number;
}

export const ASPECT_PRESETS: { id: string; label: string; ratio: number | null }[] = [
  { id: "original", label: "Original", ratio: null },
  { id: "1:1", label: "Square 1:1", ratio: 1 },
  { id: "4:3", label: "4:3", ratio: 4 / 3 },
  { id: "3:2", label: "3:2", ratio: 3 / 2 },
  { id: "16:9", label: "Wide 16:9", ratio: 16 / 9 },
  { id: "4:5", label: "Portrait 4:5", ratio: 4 / 5 },
  { id: "9:16", label: "Story 9:16", ratio: 9 / 16 },
];

export const SIZE_PRESETS: { label: string; value: number }[] = [
  { label: "Keep size", value: 0 },
  { label: "2400 px (hero)", value: 2400 },
  { label: "1920 px (full width)", value: 1920 },
  { label: "1200 px (cards)", value: 1200 },
  { label: "800 px (thumbnails)", value: 800 },
  { label: "400 px (avatars)", value: 400 },
];

export function isEditableImage(file: File | null | undefined): file is File {
  return Boolean(file && (EDITABLE_IMAGE_TYPES as readonly string[]).includes(file.type));
}

/** Final pixel size after the longest-side limit (never upscales). */
export function outputSize(area: Pick<PixelArea, "width" | "height">, maxSide: number) {
  const width = Math.max(1, Math.round(area.width));
  const height = Math.max(1, Math.round(area.height));
  const longest = Math.max(width, height);
  if (!maxSide || longest <= maxSide) return { width, height };
  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** Bounding box of a w×h rectangle rotated by `deg`. */
export function rotatedSize(width: number, height: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return {
    width: Math.abs(Math.cos(rad) * width) + Math.abs(Math.sin(rad) * height),
    height: Math.abs(Math.sin(rad) * width) + Math.abs(Math.cos(rad) * height),
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function extensionFor(format: OutputFormat): string {
  return format === "image/png" ? "png" : format === "image/jpeg" ? "jpg" : "webp";
}

/** `photo.JPG` + webp → `photo-edited.webp`. */
export function editedFileName(original: string, format: OutputFormat): string {
  const base = original.replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "-").slice(0, 80) || "image";
  return `${base}-edited.${extensionFor(format)}`;
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("This image could not be opened for editing."));
    img.src = src;
  });
}

/** Renders the edit to a Blob (browser only). */
export async function renderEditedImage(src: string, settings: EditSettings): Promise<Blob> {
  const image = await loadImage(src);
  const rotated = rotatedSize(image.naturalWidth, image.naturalHeight, settings.rotation);

  // 1. Draw the whole image rotated/flipped onto a canvas the size of its bounding box.
  const stage = document.createElement("canvas");
  stage.width = Math.round(rotated.width);
  stage.height = Math.round(rotated.height);
  const stageCtx = stage.getContext("2d");
  if (!stageCtx) throw new Error("Canvas is not available in this browser.");
  stageCtx.translate(stage.width / 2, stage.height / 2);
  stageCtx.rotate((settings.rotation * Math.PI) / 180);
  stageCtx.scale(settings.flipH ? -1 : 1, settings.flipV ? -1 : 1);
  stageCtx.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);

  // 2. Cut the crop area and scale it to the output size in one draw.
  const size = outputSize(settings.area, settings.maxSide);
  const out = document.createElement("canvas");
  out.width = size.width;
  out.height = size.height;
  const outCtx = out.getContext("2d");
  if (!outCtx) throw new Error("Canvas is not available in this browser.");
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = "high";
  if (settings.format === "image/jpeg") {
    outCtx.fillStyle = "#FFFFFF";
    outCtx.fillRect(0, 0, size.width, size.height);
  }
  outCtx.drawImage(
    stage,
    settings.area.x,
    settings.area.y,
    settings.area.width,
    settings.area.height,
    0,
    0,
    size.width,
    size.height
  );

  return new Promise((resolve, reject) => {
    out.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not encode the edited image."))),
      settings.format,
      settings.format === "image/png" ? undefined : settings.quality
    );
  });
}
