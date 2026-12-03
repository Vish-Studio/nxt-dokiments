import { LoadingStatus } from "@/components/commons/loading-status/loading-status";

/**
 * The Logo card while the logo loads. It mirrors the has-logo layout block
 * for block (caption, strip, then the file row, stacked on phones), the state
 * most people reloading the tab are in, so the card doesn't jump when the
 * data arrives.
 */
export const LogoCardSkeleton = () => (
  <>
    <LoadingStatus message="Loading your logo…" />
    <div
      aria-hidden
      className="logo-card-skeleton grid gap-4"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {[0, 1].map((index) => (
          <div
            className="grid gap-2"
            key={index}
          >
            <div className="skeleton h-4 w-24 rounded-field" />
            <div className="skeleton h-24.5 rounded-field" />
          </div>
        ))}
      </div>
      <div className="grid gap-3 sm:flex sm:items-center sm:justify-between">
        <div className="skeleton h-9 w-2/3 rounded-field sm:w-56" />
        <div className="grid grid-cols-2 gap-3 sm:flex">
          <div className="skeleton h-10 rounded-field sm:w-36" />
          <div className="skeleton h-10 rounded-field sm:w-28" />
        </div>
      </div>
    </div>
  </>
);

export default LogoCardSkeleton;
