import { LoadingStatus } from "@/components/commons/loading-status/loading-status";

/**
 * The Logo card while the logo loads. It mirrors the has-logo layout block
 * for block, the state most people reloading the tab are in, so the card
 * doesn't jump when the data arrives.
 */
export const LogoCardSkeleton = () => (
  <>
    <LoadingStatus message="Loading your logo…" />
    <div
      aria-hidden
      className="logo-card-skeleton grid gap-4"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {[0, 1].map((index) => (
          <div
            className="grid gap-2"
            key={index}
          >
            <div className="skeleton h-3 w-24 rounded-field" />
            <div className="skeleton h-24 rounded-field" />
          </div>
        ))}
      </div>
      <div className="skeleton h-10 w-full rounded-field sm:w-2/3" />
    </div>
  </>
);

export default LogoCardSkeleton;
