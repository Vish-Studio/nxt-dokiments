import { DeviceBrowser } from "@/components/website/device-browser/device-browser";
import { DevicePhone } from "@/components/website/device-phone/device-phone";
import { ShowcaseDocument } from "@/components/website/showcase-document/showcase-document";
import { SignShowcaseMockup } from "@/components/website/sign-showcase-mockup/sign-showcase-mockup";
import { documentSharingEnabled } from "@/lib/sharing/feature-flag";
import { type AppScreen, appScreens } from "@/lib/website/app-screens";
import { cn } from "@/lib/utils";

export interface FeatureVisualProps {
  /** A feature id from `websiteFeatures`. */
  featureId: string;
}

const browserSizes = "(min-width: 1024px) 44vw, 90vw";

/** Which real app page each feature shows, and the panel tone behind it. */
const browserScreens: Record<
  string,
  { panel: string; screen: AppScreen; tone: "dark" | "light"; url: string }
> = {
  clients: {
    panel: "bg-play-blue",
    screen: appScreens.clients,
    tone: "light",
    url: "dokiments.com/my-clients",
  },
  cvs: {
    panel: "bg-nox-noir",
    screen: appScreens.cv,
    tone: "dark",
    url: "dokiments.com/my-documents",
  },
  dashboard: {
    panel: "bg-golden-harvest",
    screen: appScreens.dashboard,
    tone: "light",
    url: "dokiments.com/dashboard",
  },
  documents: {
    panel: "bg-play-purple",
    screen: appScreens.documents,
    tone: "light",
    url: "dokiments.com/my-documents",
  },
  marketplace: {
    panel: "bg-play-teal",
    screen: appScreens.marketplace,
    tone: "light",
    url: "dokiments.com/marketplace",
  },
  "my-templates": {
    panel: "bg-play-pink",
    screen: appScreens.templates,
    tone: "light",
    url: "dokiments.com/my-templates",
  },
};

const panelClassName =
  "feature-visual relative overflow-hidden rounded-box p-5 sm:p-8";

/**
 * The picture beside a feature: the real app screen in a device frame on the
 * feature's own colour, a real document for the PDF, the sharing mockup, or
 * phones. Decorative, so the whole thing is `aria-hidden` and `inert`.
 */
export const FeatureVisual = ({ featureId }: FeatureVisualProps) => {
  const browser = browserScreens[featureId];

  if (browser) {
    return (
      <div
        aria-hidden
        className={cn(panelClassName, browser.panel)}
        inert
      >
        <DeviceBrowser
          alt={browser.screen.alt}
          height={browser.screen.height}
          sizes={browserSizes}
          src={browser.screen.src}
          tone={browser.tone}
          url={browser.url}
          width={browser.screen.width}
        />
      </div>
    );
  }

  if (featureId === "pdf-export") {
    return (
      <div
        aria-hidden
        className={cn(panelClassName, "bg-play-pink")}
        inert
      >
        <ShowcaseDocument
          className="mx-auto w-3/5 max-w-xs -rotate-2"
          templateId="classic-quotation"
        />
      </div>
    );
  }

  if (featureId === "sharing" && documentSharingEnabled) {
    return <SignShowcaseMockup />;
  }

  if (featureId === "mobile") {
    return (
      <div
        aria-hidden
        className={cn(panelClassName, "bg-play-purple")}
        inert
      >
        <div className="mx-auto flex max-w-md items-start justify-center gap-4">
          <DevicePhone
            alt={appScreens.companyPhone.alt}
            className="w-1/2"
            height={appScreens.companyPhone.height}
            sizes="(min-width: 1024px) 20vw, 40vw"
            src={appScreens.companyPhone.src}
            tone="light"
            width={appScreens.companyPhone.width}
          />
          {documentSharingEnabled ? (
            <DevicePhone
              alt={appScreens.notificationsPhone.alt}
              className="mt-10 w-1/2"
              height={appScreens.notificationsPhone.height}
              sizes="(min-width: 1024px) 20vw, 40vw"
              src={appScreens.notificationsPhone.src}
              tone="light"
              width={appScreens.notificationsPhone.width}
            />
          ) : null}
        </div>
      </div>
    );
  }

  return null;
};
