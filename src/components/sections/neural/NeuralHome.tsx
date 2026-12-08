import React from "react";
import { preload } from "react-dom";
import "@/styles/home-neural.css";
import { FONT_PRELOAD_OPTIONS, SELF_HOSTED_FONTS } from "@/lib/fonts/self-hosted-fonts";
import type { PageSectionBlock } from "@/types/content";
import { neuralBlockKind, type NeuralBlockKind } from "@/features/home-neural/neural-blocks";
import { NeuralRuntime } from "@/components/sections/neural/NeuralClientParts";
import {
  NeuralAbout,
  NeuralBanner,
  NeuralHero,
  NeuralRibbons,
  NeuralServices,
  NeuralStatement,
} from "@/components/sections/neural/NeuralSectionsA";
import {
  NeuralCases,
  NeuralContact,
  NeuralFeatures,
  NeuralGallery,
  NeuralPartners,
  NeuralPricing,
  NeuralTestimonials,
  type NeuralHomeData,
} from "@/components/sections/neural/NeuralSectionsB";

export const NEURAL_HOME_ROOT_ID = "nx-home-root";

function renderBlock(kind: NeuralBlockKind, section: PageSectionBlock, data: NeuralHomeData) {
  switch (kind) {
    case "hero":
      return <NeuralHero section={section} />;
    case "banner":
      return <NeuralBanner section={section} />;
    case "about":
      return <NeuralAbout section={section} />;
    case "statement":
      return <NeuralStatement section={section} />;
    case "ribbons":
      return <NeuralRibbons section={section} />;
    case "services":
      return <NeuralServices section={section} />;
    case "gallery":
      return <NeuralGallery section={section} />;
    case "features":
      return <NeuralFeatures section={section} />;
    case "pricing":
      return <NeuralPricing section={section} />;
    case "testimonials":
      return <NeuralTestimonials section={section} data={data} />;
    case "cases":
      return <NeuralCases section={section} data={data} />;
    case "partners":
      return <NeuralPartners section={section} />;
    case "contact":
      return <NeuralContact section={section} data={data} />;
    default:
      return null;
  }
}

/**
 * The new ("Neural") home page. Pure render of `neural_block` sections, so it
 * works on the server (live site) and in the editor's live preview.
 */
export function NeuralHome({
  sections,
  data,
  showHidden = false,
}: {
  sections: PageSectionBlock[];
  data: NeuralHomeData;
  /** Editor preview keeps hidden blocks in the DOM (the canvas bridge hides them). */
  showHidden?: boolean;
}) {
  // Headings use Sora; preload its latin file only on this page.
  const sora = SELF_HOSTED_FONTS.Sora.files.find((f) => f.includes("sora-latin."));
  if (sora) preload(sora, FONT_PRELOAD_OPTIONS);
  const blocks = sections.filter((s) => s.type === "neural_block" && (showHidden || s.isVisible));
  return (
    <div id={NEURAL_HOME_ROOT_ID} className="nx-home">
      {blocks.map((section) => {
        const kind = neuralBlockKind(section);
        return (
          <div
            key={section.id}
            className={`nx-block nx-block-${kind}`}
            data-ve-section-id={section.id}
            data-ve-section-type={section.type}
            hidden={!section.isVisible || undefined}
          >
            {renderBlock(kind, section, data)}
          </div>
        );
      })}
      <NeuralRuntime rootId={NEURAL_HOME_ROOT_ID} />
    </div>
  );
}
