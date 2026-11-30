import "server-only";

import { ApiError } from "@/lib/api/errors";
import { brandingEnabled } from "@/lib/branding/feature-flag";
import { hasServerStorageConfig } from "@/lib/firebase/server-config";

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
 * Call before anything touches Storage. Without a bucket configured, logo
 * uploads answer a clear `503` instead of an opaque provider error.
 */
export const assertStorageConfigured = (): void => {
  if (!hasServerStorageConfig()) {
    throw new ApiError(503, "Logo uploads aren't available right now.");
  }
};
