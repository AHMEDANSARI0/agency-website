"use client";

import React, { useState } from "react";
import { Eye, ImagePlus, SlidersHorizontal, Upload, X } from "lucide-react";
import { MediaPickerModal } from "@/features/admin/cms/MediaPickerModal";
import { ImageEditorModal } from "@/features/admin/image-editor/LazyImageEditorModal";
import { ImagePreviewDialog } from "@/features/admin/image-editor/ImagePreviewDialog";
import { isEditableImage } from "@/features/admin/image-editor/image-processing";

interface AdminImageFieldProps {
  label: string;
  value: string;
  onChange: (url: string, altText?: string) => void;
  altHint?: string;
}

const FIELD =
  "w-full rounded-lg border border-line-subtle bg-surface-card px-2.5 py-1.5 text-xs text-ink-heading";

/**
 * Image URL field: upload (opens the image editor first — crop, resize,
 * compress), edit the current image, draft preview, or pick from the library.
 */
export function AdminImageField({ label, value, onChange, altHint }: AdminImageFieldProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<{ file?: File; src?: string } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const canEditCurrent = /^\/(?!\/)/.test(value);

  function pick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!isEditableImage(file)) {
      setMessage("Choose a JPEG, PNG or WebP image.");
      return;
    }
    setEditing({ file });
  }

  async function upload(file: File) {
    setEditing(null);
    setBusy(true);
    setMessage("");
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("category", "image");
      form.set("altText", altHint || label);
      const response = await fetch("/api/admin/media", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok || !data.asset?.url) throw new Error(data.error || "Upload failed.");
      onChange(data.asset.url, data.asset.altText);
      setMessage("Uploaded as a draft — check the preview, then Save / Publish.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <span className="block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
        {label}
      </span>
      <div className="flex items-center gap-2">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={value}
            alt=""
            className="h-10 w-14 shrink-0 rounded-md border border-line-subtle object-cover"
          />
        ) : (
          <span className="flex h-10 w-14 shrink-0 items-center justify-center rounded-md border border-dashed border-line-subtle text-ink-muted">
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="/uploads/... or https://..."
          className={FIELD}
          aria-label={`${label} URL`}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-line-subtle px-2 py-1 text-[11px] text-ink-heading hover:border-primary/50">
          <Upload className="h-3 w-3" aria-hidden="true" />
          {busy ? "Uploading..." : "Upload"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={pick}
            disabled={busy}
          />
        </label>
        {value && canEditCurrent && (
          <button
            type="button"
            onClick={() => setEditing({ src: value })}
            className="inline-flex items-center gap-1 rounded-md border border-line-subtle px-2 py-1 text-[11px] text-ink-heading hover:border-primary/50"
          >
            <SlidersHorizontal className="h-3 w-3" aria-hidden="true" /> Edit image
          </button>
        )}
        {value && (
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1 rounded-md border border-line-subtle px-2 py-1 text-[11px] text-ink-heading hover:border-primary/50"
          >
            <Eye className="h-3 w-3" aria-hidden="true" /> Preview
          </button>
        )}
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="rounded-md border border-line-subtle px-2 py-1 text-[11px] text-ink-heading hover:border-primary/50"
        >
          Media library
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-ink-muted hover:text-primary"
          >
            <X className="h-3 w-3" aria-hidden="true" /> Clear
          </button>
        )}
        {message && <span className="text-[11px] text-ink-muted">{message}</span>}
      </div>
      {editing && (
        <ImageEditorModal
          file={editing.file}
          src={editing.src}
          onCancel={() => setEditing(null)}
          onConfirm={upload}
        />
      )}
      {previewOpen && value && (
        <ImagePreviewDialog src={value} onClose={() => setPreviewOpen(false)} />
      )}
      <MediaPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(asset) => {
          onChange(asset.url, asset.altText);
          setPickerOpen(false);
        }}
      />
    </div>
  );
}
