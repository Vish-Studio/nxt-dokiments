import { Buildings, GraduationCap } from "@phosphor-icons/react/dist/ssr";

import { AudiencePanel } from "@/components/website/audience-panel/audience-panel";
import { clean, headingFrom, stringList } from "@/lib/cms/merge";
import type { AudienceSplitContent } from "@/lib/cms/types";
import { SectionHeading } from "@/components/website/section-heading/section-heading";
import { ShowcaseDocument } from "@/components/website/showcase-document/showcase-document";
import { studentCvValues } from "@/lib/website/student-cv";

/**
 * "Who it's for" on the homepage: two large panels, one per audience, that
 * say what Dokiments does for them in a line and send people to the full page.
 * The detail lives on For students and For companies.
 */
export interface AudienceSplitProps {
  content?: AudienceSplitContent;
}

const defaultPanels = [
  {
    description:
      "Make your first application stand out, and be ready when your first client asks for a quote.",
    label: "For students",
    linkLabel: "See how it helps students",
    points: [
      "A CV built for a first job",
      "Free to start, export as a PDF",
      "Quotations and invoices for side projects",
    ],
    title: "Your first CV, and your first client.",
  },
  {
    description:
      "Send consistent, professional paperwork from every team, without rebuilding it each time.",
    label: "For companies",
    linkLabel: "See how it helps companies",
    points: [
      "Saved templates every team can reuse",
      "Client details that fill themselves in",
      "Polished PDFs, ready to send",
    ],
    title: "Paperwork that looks like one company.",
  },
];

export const AudienceSplit = ({ content }: AudienceSplitProps) => {
  const [students, companies] = defaultPanels.map((base, index) => {
    const { points, ...rest } = content?.panels?.[index] ?? {};

    return {
      ...base,
      ...clean(rest),
      points: stringList(base.points, points),
    };
  });

  return (
    <section
      className="audience-split bg-white px-5 py-24 text-nox-noir sm:px-8 lg:px-10"
      id="audiences"
    >
      <div className="mx-auto max-w-8xl">
        <SectionHeading
          {...headingFrom(content, {
            description:
              "Dokiments adapts to the work you do. See how it helps.",
            eyebrow: "Who it's for",
            highlight: "start here.",
            title: "Whoever you write for, start here.",
          })}
        />

        <div className="website-stagger mt-14 grid gap-4 lg:grid-cols-2">
          <AudiencePanel
            accent="bg-play-pink"
            description={students.description}
            href="/for-students"
            icon={GraduationCap}
            label={students.label}
            linkLabel={students.linkLabel}
            points={students.points}
            title={students.title}
            visual={
              <>
                <ShowcaseDocument
                  className="absolute bottom-[-4%] right-[36%] w-[56%] -rotate-6"
                  templateId="minimalist-cv"
                  values={studentCvValues}
                />
                <ShowcaseDocument
                  className="absolute bottom-[-10%] right-[-6%] w-[62%] rotate-3"
                  templateId="classic-cv"
                  values={studentCvValues}
                />
              </>
            }
          />
          <AudiencePanel
            accent="bg-play-blue"
            description={companies.description}
            href="/for-companies"
            icon={Buildings}
            label={companies.label}
            linkLabel={companies.linkLabel}
            points={companies.points}
            title={companies.title}
            visual={
              <>
                <ShowcaseDocument
                  className="absolute bottom-[-4%] right-[36%] w-[56%] -rotate-6"
                  templateId="classic-invoice"
                />
                <ShowcaseDocument
                  className="absolute bottom-[-10%] right-[-6%] w-[62%] rotate-3"
                  templateId="classic-quotation"
                />
              </>
            }
          />
        </div>
      </div>
    </section>
  );
};
