"use client";

import React, { useCallback, useEffect, useState } from "react";
import Cropper, { type Area, type MediaSize } from "react-easy-crop";
import "react-easy-crop/react-easy-crop.css";
import {
  ArrowLeft,
  Eye,
  FlipHorizontal2,
  FlipVertical2,
  Loader2,
  RotateCcw,
  RotateCw,
  Upload,
  X,
} from "lucide-react";
import {
  ASPECT_PRESETS,
  SIZE_PRESETS,
  editedFileName,
  formatBytes,
  outputSize,
  renderEditedImage,
  type OutputFormat,
} from "@/features/admin/image-editor/image-processing";
import { ImagePlacementPreview } from "@/features/admin/image-editor/ImagePlacementPreview";

interface ImageEditorModalProps {
  /** The picked file to edit before upload… */
  file?: File | null;
  /** …or an existing same-origin image URL to edit and re-upload. */
  src?: string | null;
  defaultAspect?: string;
  defaultMaxSide?: number;
  confirmLabel?: string;
  originalLabel?: string;
  onCancel: () => void;
  onConfirm: (file: File) => void | Promise<void>;
}

const label = "block text-[11px] font-semibold uppercase tracking-wide text-[#616161]";
const field =
  "mt-1 w-full rounded-lg border border-[#D4D4D4] bg-white px-2.5 py-1.5 text-[13px] text-[#303030]";
const ghostBtn =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#D4D4D4] bg-white px-3 py-1.5 text-[13px] font-medium text-[#303030] hover:bg-[#F7F7F7] disabled:opacity-50";
const primaryBtn =
  "inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#303030] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-[#1A1A1A] disabled:opacity-50";

/**
 * Crop · rotate · flip · resize · compress an image in the browser, preview
 * how it will look on the site, then hand the result back for upload.
 * Cropping UI: react-easy-crop (MIT).
 */
export function ImageEditorModal({
  file,
  src,
  defaultAspect = "original",
  defaultMaxSide = 1920,
  confirmLabel = "Upload edited image",
  originalLabel = "Upload original",
  onCancel,
  onConfirm,
}: ImageEditorModalProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [aspectId, setAspectId] = useState(defaultAspect);
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(null);
  const [area, setArea] = useState<Area | null>(null);
  const [maxSide, setMaxSide] = useState(defaultMaxSide);
  const [format, setFormat] = useState<OutputFormat>("image/webp");
  const [quality, setQuality] = useState(0.85);
  const [step, setStep] = useState<"edit" | "preview">("edit");
  const [result, setResult] = useState<{ blob: Blob; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (file) {
      const url = URL.createObjectURL(file);
      setImageUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setImageUrl(src || null);
    return undefined;
  }, [file, src]);

  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const preset = ASPECT_PRESETS.find((p) => p.id === aspectId) ?? ASPECT_PRESETS[0];
  const aspect = preset.ratio ?? (natural ? natural.width / natural.height : 4 / 3);
  const finalSize = area ? outputSize(area, maxSide) : null;

  const onCropComplete = useCallback((_: Area, pixels: Area) => setArea(pixels), []);

  const buildResult = async () => {
    if (!imageUrl || !area) return null;
    setBusy(true);
    setError("");
    try {
      const blob = await renderEditedImage(imageUrl, { area, rotation, flipH, flipV, maxSide, format, quality });
      const next = { blob, url: URL.createObjectURL(blob) };
      setResult(next);
      return next;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process this image.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    const ready = result ?? (await buildResult());
    if (!ready) return;
    const name = editedFileName(file?.name || src?.split("/").pop() || "image", format);
    setBusy(true);
    try {
      await onConfirm(new File([ready.blob], name, { type: format }));
    } finally {
      setBusy(false);
    }
  };

  const invalidate = () => {
    if (result) setResult(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit image"
      data-testid="image-editor"
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-3 sm:p-6"
    >
      <div className="flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="flex items-center gap-2 border-b border-[#E3E3E3] px-4 py-3">
          {step === "preview" && (
            <button type="button" className={ghostBtn} onClick={() => setStep("edit")}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to edit
            </button>
          )}
          <h2 className="text-[15px] font-semibold text-[#303030]">
            {step === "edit" ? "Edit image" : "Draft preview — how it will look"}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close image editor"
            className="ml-auto rounded-lg p-1.5 text-[#616161] hover:bg-[#F1F1F1]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto" data-lenis-prevent="">
          {step === "edit" ? (
            <div className="grid gap-0 md:grid-cols-[1fr_280px]">
              <div className="relative h-[46vh] min-h-[280px] bg-[#1A1A1A] md:h-[60vh]">
                {imageUrl && (
                  <Cropper
                    image={imageUrl}
                    crop={crop}
                    zoom={zoom}
                    rotation={rotation}
                    aspect={aspect}
                    minZoom={1}
                    maxZoom={5}
                    showGrid
                    disableAutomaticStylesInjection
                    transform={`translate(${crop.x}px, ${crop.y}px) rotate(${rotation}deg) scale(${zoom}) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})`}
                    onCropChange={setCrop}
                    onZoomChange={(z) => { setZoom(z); invalidate(); }}
                    onRotationChange={(r) => { setRotation(r); invalidate(); }}
                    onCropComplete={(a, p) => { onCropComplete(a, p); invalidate(); }}
                    onMediaLoaded={(m: MediaSize) => setNatural({ width: m.naturalWidth, height: m.naturalHeight })}
                    mediaProps={{ crossOrigin: "anonymous" }}
                  />
                )}
              </div>

              <div className="space-y-4 border-t border-[#E3E3E3] p-4 md:border-l md:border-t-0">
                <div>
                  <span className={label}>Crop</span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {ASPECT_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={aspectId === p.id}
                        onClick={() => { setAspectId(p.id); invalidate(); }}
                        className={`rounded-md border px-2 py-1 text-[12px] ${
                          aspectId === p.id
                            ? "border-[#303030] bg-[#303030] text-white"
                            : "border-[#D4D4D4] text-[#303030] hover:bg-[#F7F7F7]"
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="block">
                  <span className={label}>Zoom · {zoom.toFixed(1)}×</span>
                  <input type="range" min={1} max={5} step={0.05} value={zoom}
                    onChange={(e) => { setZoom(Number(e.target.value)); invalidate(); }}
                    className="mt-1 w-full accent-[#303030]" />
                </label>

                <div>
                  <span className={label}>Rotate · {Math.round(rotation)}°</span>
                  <input type="range" min={-180} max={180} step={1} value={rotation} aria-label="Rotation"
                    onChange={(e) => { setRotation(Number(e.target.value)); invalidate(); }}
                    className="mt-1 w-full accent-[#303030]" />
                  <div className="mt-1.5 flex gap-1.5">
                    <button type="button" className={ghostBtn} aria-label="Rotate left 90°"
                      onClick={() => { setRotation((r) => ((r - 90 + 540) % 360) - 180); invalidate(); }}>
                      <RotateCcw className="h-4 w-4" />
                    </button>
                    <button type="button" className={ghostBtn} aria-label="Rotate right 90°"
                      onClick={() => { setRotation((r) => ((r + 90 + 540) % 360) - 180); invalidate(); }}>
                      <RotateCw className="h-4 w-4" />
                    </button>
                    <button type="button" className={ghostBtn} aria-pressed={flipH} aria-label="Flip horizontally"
                      onClick={() => { setFlipH((v) => !v); invalidate(); }}>
                      <FlipHorizontal2 className="h-4 w-4" />
                    </button>
                    <button type="button" className={ghostBtn} aria-pressed={flipV} aria-label="Flip vertically"
                      onClick={() => { setFlipV((v) => !v); invalidate(); }}>
                      <FlipVertical2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <label className="block">
                  <span className={label}>Resize (longest side)</span>
                  <select className={field} value={maxSide}
                    onChange={(e) => { setMaxSide(Number(e.target.value)); invalidate(); }}>
                    {SIZE_PRESETS.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className={label}>Format</span>
                    <select className={field} value={format}
                      onChange={(e) => { setFormat(e.target.value as OutputFormat); invalidate(); }}>
                      <option value="image/webp">WebP (smallest)</option>
                      <option value="image/jpeg">JPEG</option>
                      <option value="image/png">PNG (lossless)</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className={label}>Quality · {Math.round(quality * 100)}</span>
                    <input type="range" min={0.4} max={1} step={0.05} value={quality}
                      disabled={format === "image/png"}
                      onChange={(e) => { setQuality(Number(e.target.value)); invalidate(); }}
                      className="mt-2.5 w-full accent-[#303030] disabled:opacity-40" />
                  </label>
                </div>

                <p className="rounded-lg bg-[#F7F7F7] px-3 py-2 text-[12px] text-[#616161]">
                  Output: {finalSize ? `${finalSize.width} × ${finalSize.height}px` : "…"}
                  {file && <> · original {formatBytes(file.size)}</>}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4 p-4">
              {result && (
                <>
                  <p className="text-[13px] text-[#616161]">
                    Final file: <strong className="text-[#303030]">{formatBytes(result.blob.size)}</strong>
                    {finalSize && <> · {finalSize.width} × {finalSize.height}px</>}
                    {file && result.blob.size < file.size && (
                      <> · {Math.round((1 - result.blob.size / file.size) * 100)}% smaller than the original</>
                    )}
                  </p>
                  <ImagePlacementPreview src={result.url} />
                </>
              )}
            </div>
          )}
        </div>

        <footer className="flex flex-wrap items-center gap-2 border-t border-[#E3E3E3] px-4 py-3">
          {error && <p className="text-[12px] text-[#B42318]" role="alert">{error}</p>}
          <div className="ml-auto flex flex-wrap gap-2">
            {file && (
              <button type="button" className={ghostBtn} disabled={busy} onClick={() => void onConfirm(file)}>
                {originalLabel}
              </button>
            )}
            {step === "edit" && (
              <button type="button" className={ghostBtn} disabled={busy || !area}
                onClick={async () => { if (await buildResult()) setStep("preview"); }}>
                <Eye className="h-4 w-4" aria-hidden="true" /> Preview
              </button>
            )}
            <button type="button" className={primaryBtn} disabled={busy || !area} onClick={() => void confirm()}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
              {confirmLabel}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
