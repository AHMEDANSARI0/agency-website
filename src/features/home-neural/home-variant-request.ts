import { cache } from "react";
import type { SiteSettings } from "@/types/content";
import { resolveHomeVariant } from "@/features/home-neural/neural-blocks";

export { NeuralHomePage } from "@/features/home-neural/NeuralHomePage";

/** Per-request flag: the editor's classic-home preview renders "/" as classic. */
const requestFlags = cache(() => ({ forceClassic: false }));

export function forceClassicHomeForThisRequest(): void {
  requestFlags().forceClassic = true;
}

/** True when "/" must render the new (Neural) home for this request. */
export function shouldRenderNeuralHome(settings: SiteSettings): boolean {
  return resolveHomeVariant(settings) === "neural" && !requestFlags().forceClassic;
}
