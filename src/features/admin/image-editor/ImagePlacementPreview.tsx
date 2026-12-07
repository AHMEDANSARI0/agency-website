"use client";

import React from "react";

interface ImagePlacementPreviewProps {
  src: string;
  alt?: string;
}

const PLACEMENTS: { id: string; label: string; hint: string; frame: string }[] = [
  { id: "hero", label: "Wide banner", hint: "Page headers & hero sections", frame: "aspect-[21/9] w-full" },
  { id: "card", label: "Card", hint: "Services, projects, blog cards", frame: "aspect-[16/10] w-full" },
  { id: "square", label: "Square", hint: "Logos, partner tiles", frame: "aspect-square w-full" },
  { id: "avatar", label: "Avatar", hint: "Team & founder photos", frame: "aspect-square w-16 rounded-full" },
];

/**
 * Draft preview: how an image will be cropped in the site's common slots,
 * before it is uploaded (image editor) or after (any image field).
 */
export function ImagePlacementPreview({ src, alt = "" }: ImagePlacementPreviewProps) {
  return (
    <div className="space-y-4" data-testid="image-placement-preview">
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <figure className="space-y-1.5">
          <div className="overflow-hidden rounded-xl border border-[#E3E3E3] bg-[#F1F1F1]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={alt} className={`${PLACEMENTS[0].frame} object-cover`} />
          </div>
          <figcaption className="text-[12px] text-[#616161]">
            <span className="font-semibold text-[#303030]">{PLACEMENTS[0].label}</span> · {PLACEMENTS[0].hint}
          </figcaption>
        </figure>
        <figure className="space-y-1.5">
          <div className="mx-auto w-[150px] overflow-hidden rounded-[22px] border-4 border-[#303030] bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" className="aspect-[4/5] w-full object-cover" />
            <div className="space-y-1 p-2">
              <span className="block h-1.5 w-3/4 rounded bg-[#E3E3E3]" />
              <span className="block h-1.5 w-1/2 rounded bg-[#EBEBEB]" />
            </div>
          </div>
          <figcaption className="text-center text-[12px] text-[#616161]">
            <span className="font-semibold text-[#303030]">Mobile</span> · phone screen
          </figcaption>
        </figure>
      </div>
      <div className="grid grid-cols-[1fr_1fr_auto] items-start gap-4">
        {PLACEMENTS.slice(1).map((p) => (
          <figure key={p.id} className="space-y-1.5">
            <div className={`overflow-hidden border border-[#E3E3E3] bg-[#F1F1F1] ${p.id === "avatar" ? "rounded-full" : "rounded-xl"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="" className={`${p.frame} object-cover`} />
            </div>
            <figcaption className="text-[12px] text-[#616161]">
              <span className="font-semibold text-[#303030]">{p.label}</span>
              {p.id !== "avatar" && <> · {p.hint}</>}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
