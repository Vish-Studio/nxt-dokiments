import { FaqItem } from "@/components/website/faq-item/faq-item";
import { SectionHeading } from "@/components/website/section-heading/section-heading";
import { faqItems, resolveFaqAnswer } from "@/components/website/faq/faq-items";
import { headingFrom, mergeList } from "@/lib/cms/merge";
import type { FaqContent } from "@/lib/cms/types";
import { toJsonLd } from "@/lib/seo/site";

export interface FaqProps {
  content?: FaqContent;
}

export const Faq = ({ content }: FaqProps) => {
  const items = mergeList(faqItems, content?.items).map((item) => ({
    ...item,
    answer: resolveFaqAnswer(item.answer),
  }));
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <section
      className="faq bg-white px-5 py-24 text-nox-noir sm:px-8 lg:px-10"
      id="faq"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: toJsonLd(faqSchema) }}
      />
      <div className="mx-auto grid max-w-8xl gap-12 lg:grid-cols-[0.72fr_1.28fr]">
        {/* Pinned below the fixed h-20 header while the questions scroll; self-start stops the grid stretching it. */}
        <SectionHeading
          className="lg:sticky lg:top-28 lg:self-start"
          {...headingFrom(content, {
            description:
              "Dokiments is built for repeat document work. Sign in once, save the templates that fit, and come back to the same workspace when the next document is due.",
            eyebrow: "FAQ",
            highlight: "answered.",
            title: "Questions, answered.",
          })}
        />

        <div className="border-t border-steel-mist">
          {items.map((item, index) => (
            <FaqItem
              answer={item.answer}
              defaultOpen={index === 0}
              key={item.question}
              question={item.question}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
