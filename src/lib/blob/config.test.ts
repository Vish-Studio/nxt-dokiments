import { describe, expect, it } from "vitest";

import { resolveBlobBackend } from "./config";

describe("resolveBlobBackend", () => {
  it("uses the production token in Production and ignores the staging one", () => {
    expect(
      resolveBlobBackend({
        BLOB_READ_WRITE_TOKEN: " prod ",
        STAGING_BLOB_READ_WRITE_TOKEN: "staging",
        VERCEL_ENV: "production",
      }),
    ).toEqual({ kind: "vercel", token: "prod" });
  });

  it("uses the staging token in Preview and never the production one", () => {
    expect(
      resolveBlobBackend({
        BLOB_READ_WRITE_TOKEN: "prod",
        STAGING_BLOB_READ_WRITE_TOKEN: "staging",
        VERCEL_ENV: "preview",
      }),
    ).toEqual({ kind: "vercel", token: "staging" });
    expect(
      resolveBlobBackend({
        BLOB_READ_WRITE_TOKEN: "prod",
        VERCEL_ENV: "preview",
      }),
    ).toBeNull();
  });

  it("is unavailable, not local, on a deployment missing its token", () => {
    expect(
      resolveBlobBackend({ NODE_ENV: "production", VERCEL_ENV: "production" }),
    ).toBeNull();
  });

  it("uses the local folder outside Vercel, even with tokens set", () => {
    expect(
      resolveBlobBackend({
        BLOB_READ_WRITE_TOKEN: "prod",
        NODE_ENV: "development",
      }),
    ).toEqual({ kind: "local" });
  });

  it("never falls back to the local folder in a production build", () => {
    expect(resolveBlobBackend({ NODE_ENV: "production" })).toBeNull();
  });
});
