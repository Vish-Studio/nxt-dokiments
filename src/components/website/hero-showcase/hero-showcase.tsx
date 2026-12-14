"use client";

import { useState } from "react";

import { HeroIntro } from "@/components/website/hero-intro/hero-intro";
import { mergeList } from "@/lib/cms/merge";
import type { HeroContent } from "@/lib/cms/types";
import { heroIntroSteps } from "@/components/website/hero-intro/hero-intro-steps";
import {
  HeroProductMockup,
  type HeroSceneId,
} from "@/components/website/hero-product-mockup/hero-product-mockup";

/**
 * The two halves of the hero, kept in step: the intro card on the left walks
 * through the app's process, and the device scene on the right switches to the
 * page each step talks about. `HeroIntro` owns the steps and autoplay; this
 * only mirrors its active step into `HeroProductMockup`.
 *
 * Renders the grid's two cells, so it sits directly inside the hero grid.
 */
export interface HeroShowcaseProps {
  steps?: HeroContent["steps"];
}

export const HeroShowcase = ({ steps: stepsContent }: HeroShowcaseProps) => {
  const steps = mergeList(heroIntroSteps, stepsContent);
  const [activeStepId, setActiveStepId] = useState<HeroSceneId>(
    steps[0].id as HeroSceneId,
  );

  return (
    <>
      <div className="hero-intro-column flex min-w-0 flex-col p-3 lg:h-[calc(100vh-8rem)] lg:min-h-[calc(100vh-8rem)] lg:p-4 lg:pr-0">
        <HeroIntro
          onStepChange={(index) =>
            setActiveStepId(steps[index].id as HeroSceneId)
          }
          steps={steps}
        />
      </div>

      <HeroProductMockup activeStepId={activeStepId} />
    </>
  );
};
