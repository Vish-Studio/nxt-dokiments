import { afterEach, describe, expect, it } from "vitest";

import {
  ADMIN_RATE_LIMIT,
  ADMIN_RATE_WINDOW_MS,
  assertWithinAdminRateLimit,
  MAX_TRACKED_SESSIONS,
  resetAdminRateLimit,
} from "@/lib/api/admin-rate-limit";
import { ApiError, handleApiError } from "@/lib/api/errors";

const NOW = 1_800_000_000_000;

const call = (key: string, now = NOW) => assertWithinAdminRateLimit(key, now);

const refusal = (key: string, now = NOW): ApiError => {
  try {
    call(key, now);
  } catch (error) {
    return error as ApiError;
  }
  throw new Error("Expected the call to be refused.");
};

afterEach(() => {
  resetAdminRateLimit();
});

describe("assertWithinAdminRateLimit", () => {
  it("allows exactly the limit in a window, then refuses with 429 and Retry-After", () => {
    for (let index = 0; index < ADMIN_RATE_LIMIT; index += 1) call("admin-a");

    const error = refusal("admin-a", NOW + 20_000);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(429);
    expect(error.retryAfterSeconds).toBe(40);
  });

  it("starts a fresh window once the old one has passed", () => {
    for (let index = 0; index < ADMIN_RATE_LIMIT; index += 1) call("admin-a");
    expect(refusal("admin-a").status).toBe(429);

    expect(() => call("admin-a", NOW + ADMIN_RATE_WINDOW_MS)).not.toThrow();
  });

  it("counts each session on its own", () => {
    for (let index = 0; index < ADMIN_RATE_LIMIT; index += 1) call("admin-a");

    expect(refusal("admin-a").status).toBe(429);
    expect(() => call("admin-b")).not.toThrow();
  });

  it("keeps memory bounded, dropping expired windows first and then the oldest", () => {
    for (let index = 0; index < MAX_TRACKED_SESSIONS; index += 1)
      call(`old-${index}`, NOW);

    // Everything expired: a new session clears the old windows instead of growing.
    call("fresh", NOW + ADMIN_RATE_WINDOW_MS);
    // The old sessions were dropped, so one of them starts from zero again.
    for (let index = 0; index < ADMIN_RATE_LIMIT; index += 1)
      call("old-0", NOW + ADMIN_RATE_WINDOW_MS);
    expect(refusal("old-0", NOW + ADMIN_RATE_WINDOW_MS).status).toBe(429);

    // All still inside their window: the oldest entry is evicted to make room.
    resetAdminRateLimit();
    for (let index = 0; index < MAX_TRACKED_SESSIONS; index += 1)
      call(`s-${index}`, NOW);
    for (let index = 0; index < ADMIN_RATE_LIMIT - 1; index += 1) call("s-0", NOW);
    call("newcomer", NOW);
    expect(() => call("s-0", NOW)).not.toThrow();
  });
});

describe("handleApiError with a retry time", () => {
  it("sends Retry-After with the 429 and a user-safe message", async () => {
    const response = handleApiError(
      new ApiError(429, "Too many requests.", { retryAfterSeconds: 12 }),
    );

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("12");
    expect(await response.json()).toEqual({ error: "Too many requests." });
  });

  it("sends no Retry-After for an ordinary error", () => {
    const response = handleApiError(new ApiError(404, "Not found."));

    expect(response.headers.get("Retry-After")).toBeNull();
  });
});
