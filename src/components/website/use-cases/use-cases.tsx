import type { Icon } from "@phosphor-icons/react";

import { SectionHeading } from "@/components/website/section-heading/section-heading";
import { ShowcaseCard } from "@/components/website/showcase-card/showcase-card";
import { ShowcaseDocument } from "@/components/website/showcase-document/showcase-document";

export interface UseCaseItem {
  accent: string;
  description: string;
  /** Where the card links. Defaults to the marketplace. */
  href?: string;
  icon: Icon;
  /** Defaults to "Browse templates". */
  linkLabel?: string;
  tag: string;
  /** The catalog document drawn on the card. */
  templateId: string;
  title: string;
  /** Field values for the drawn document (a student's CV, say). */
  values?: Record<string, string>;
}

export interface UseCasesProps {
  description: string;
  eyebrow?: string;
  highlight: string;
  /** Anchor id, so the footer can link to `/for-companies#use-cases`. */
  id?: string;
  items: UseCaseItem[];
  title: string;
}

/**
 * A row of audience cards, each with a real document: used by For companies
 * (one card per department) and For students (one per situation). The caller
 * supplies the words; the layout is the same on both.
 */
export const UseCases = ({
  description,
  eyebrow,
  highlight,
  id = "use-cases",
  items,
  title,
}: UseCasesProps) => {
  return (
    <section
      className="use-cases bg-white px-5 py-24 text-nox-noir sm:px-8 lg:px-10"
      id={id}
    >
      <div className="mx-auto max-w-8xl">
        <SectionHeading
          align="center"
          description={description}
          eyebrow={eyebrow}
          highlight={highlight}
          title={title}
        />

        <div className="website-stagger mt-14 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {items.map((item) => (
            <ShowcaseCard
              accent={item.accent}
              description={item.description}
              href={item.href ?? "/marketplace"}
              icon={item.icon}
              key={item.title}
              linkLabel={item.linkLabel ?? "Browse templates"}
              tag={item.tag}
              title={item.title}
              visual={
                <ShowcaseDocument
                  className="absolute left-1/2 top-[12%] w-3/5 -translate-x-1/2 -rotate-3"
                  templateId={item.templateId}
                  values={item.values}
                />
              }
            />
          ))}
        </div>
      </div>
    </section>
  );
};
