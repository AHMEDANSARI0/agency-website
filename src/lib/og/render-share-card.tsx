import fs from "node:fs/promises";
import path from "node:path";
import React from "react";
import { ImageResponse } from "next/og";
import { SHARE_CARD_FONTS, SHARE_CARD_SIZE, ShareCard, type ShareCardModel } from "@/lib/og/share-card";

/**
 * Phase 32 — draws a share card to PNG with next/og. Runs at deploy time (and in
 * `next dev`), never on the live Worker: one card costs ~200 ms CPU, far above the
 * Workers Free 10 ms limit. Fonts (OFL) live in src/lib/og/fonts as WOFF latin
 * subsets because satori cannot read the site's WOFF2 files.
 */

type FontDef = { name: string; data: ArrayBuffer; weight: 500 | 700 | 800; style: "normal" };
let fontsPromise: Promise<FontDef[]> | null = null;

function loadFonts(): Promise<FontDef[]> {
  if (!fontsPromise) {
    const dir = path.join(process.cwd(), "src", "lib", "og", "fonts");
    const read = async (file: string) => {
      const buf = await fs.readFile(path.join(dir, file));
      return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
    };
    fontsPromise = Promise.all([
      read("PlusJakartaSans-latin-700.woff"),
      read("PlusJakartaSans-latin-800.woff"),
      read("Inter-latin-500.woff"),
    ]).then(([bold, extra, inter]) => [
      { name: SHARE_CARD_FONTS.heading, data: bold, weight: 700, style: "normal" },
      { name: SHARE_CARD_FONTS.heading, data: extra, weight: 800, style: "normal" },
      { name: SHARE_CARD_FONTS.body, data: inter, weight: 500, style: "normal" },
    ]);
    fontsPromise.catch(() => {
      fontsPromise = null;
    });
  }
  return fontsPromise;
}

export async function renderShareCardPng(model: ShareCardModel): Promise<Buffer> {
  const fonts = await loadFonts();
  const image = new ImageResponse(<ShareCard model={model} />, {
    ...SHARE_CARD_SIZE,
    fonts,
  });
  return Buffer.from(await image.arrayBuffer());
}

/** True while `next build` prerenders, or in `next dev`. False on the live Worker. */
export function canDrawShareCards(): boolean {
  return (
    process.env.NEXT_PHASE === "phase-production-build" ||
    process.env.NODE_ENV === "development"
  );
}

/** Deploy-time copy into public/og so the host serves it as a plain static file. */
export async function writeShareCardFile(key: string, png: Buffer): Promise<void> {
  if (process.env.NEXT_PHASE !== "phase-production-build") return;
  const file = path.join(process.cwd(), "public", "og", `${key}.png`);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, png);
}
