import "server-only";

import { ApiError } from "@/lib/api/errors";
import { brandingEnabled } from "@/lib/branding/feature-flag";
import { hasBlobConfig } from "@/lib/blob/config";
import { hasServerFirebaseConfig } from "@/lib/firebase/server-config";

/**
 * Call first in every logo API route. While the feature flag is off the
 * routes answer `404`, exactly as if they did not exist.
 */
export const assertBrandingEnabled = (): void => {
  if (!brandingEnabled) {
    throw new ApiError(404, "Not found.");
  }
};

/**
 * Call before anything stores a logo. Without Firebase configured (the logo
 * record is kept there) or a blob store for this environment (see
 * `resolveBlobBackend`), logo uploads answer a clear `503` instead of an
 * opaque provider error.
 */
export const assertStorageConfigured = (): void => {
  if (!hasServerFirebaseConfig() || !hasBlobConfig()) {
    throw new ApiError(503, "Logo uploads aren't available right now.");
  }
};
