"use client";

import { useState } from "react";

import { FeatureTabButton } from "@/components/website/feature-tab-button/feature-tab-button";
import { FeatureTabVisual } from "@/components/website/feature-tab-visual/feature-tab-visual";
import { featureTabs } from "@/components/website/feature-tabs/feature-tabs-data";
import { headingFrom, mergeList } from "@/lib/cms/merge";
import type { FeatureTabsContent } from "@/lib/cms/types";
import { SectionHeading } from "@/components/website/section-heading/section-heading";

export interface FeatureTabsProps {
  content?: FeatureTabsContent;
}

export const FeatureTabs = ({ content }: FeatureTabsProps) => {
  const tabs = mergeList(featureTabs, content?.tabs);
  const [activeId, setActiveId] = useState(tabs[0].id);

  return (
    <section
      className="feature-tabs bg-base-200 px-5 py-24 text-nox-noir sm:px-8 lg:px-10"
      id="overview"
    >
      <div className="mx-auto max-w-8xl">
        <SectionHeading
          align="center"
          {...headingFrom(content, {
            description:
              "Your dashboard, documents, CVs, saved templates, clients and the marketplace, in the same account and the same order as the app.",
            highlight: "in one place.",
            title: "Your whole document workspace, in one place.",
          })}
        />

        <div className="mt-16 grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-center lg:gap-16">
          <ul className="grid gap-2">
            {tabs.map((tab, index) => (
              <FeatureTabButton
                accent={tab.accent}
                description={tab.description}
                href={tab.href}
                id={tab.id}
                isActive={tab.id === activeId}
                key={tab.id}
                linkLabel={tab.linkLabel}
                onProgressEnd={() =>
                  setActiveId(tabs[(index + 1) % tabs.length].id)
                }
                onSelect={() => setActiveId(tab.id)}
                step={index + 1}
                title={tab.title}
              />
            ))}
          </ul>

          <div className="relative aspect-square overflow-hidden rounded-box bg-white sm:aspect-4/3">
            {tabs.map((tab, index) => (
              <FeatureTabVisual
                background={tab.panel ?? tab.accent}
                isActive={tab.id === activeId}
                key={tab.id}
                priority={index === 0}
                screen={tab.screen}
                tone={tab.tone}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
