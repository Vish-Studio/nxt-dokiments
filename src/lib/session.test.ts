import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  isSessionExpired,
  SESSION_MAX_AGE_MS,
  sessionDeadline,
  SUPERADMIN_SESSION_MAX_AGE_MS,
  type SessionData,
} from "@/lib/session";
import type { AuthUser } from "@/types/auth";

const SIGNED_IN_AT = Date.UTC(2026, 11, 6, 8, 0);
const HOUR = 3_600_000;

const user = (role: AuthUser["role"]) => ({ role }) as AuthUser;

/** A session signed in at `SIGNED_IN_AT`, as `startSession` stamps it. */
const sessionFor = (
  role: AuthUser["role"],
  absoluteExpiresAt = SIGNED_IN_AT + SESSION_MAX_AGE_MS,
): Partial<SessionData> => ({ absoluteExpiresAt, user: user(role) });

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("sessionDeadline", () => {
  it("is one day from sign-in for a customer, and four hours for a superadmin", () => {
    expect(sessionDeadline(sessionFor("gold"))).toBe(SIGNED_IN_AT + 24 * HOUR);
    expect(sessionDeadline(sessionFor("superadmin"))).toBe(
      SIGNED_IN_AT + SUPERADMIN_SESSION_MAX_AGE_MS,
    );
    expect(SUPERADMIN_SESSION_MAX_AGE_MS).toBe(4 * HOUR);
  });

  it("is zero for a session with no deadline, so it counts as already past", () => {
    expect(sessionDeadline(null)).toBe(0);
    expect(sessionDeadline({ user: user("superadmin") })).toBe(0);
  });

  it("never goes backwards when a token refresh rewrites the session", () => {
    const refreshed = {
      ...sessionFor("superadmin"),
      expiresAt: SIGNED_IN_AT + 5 * HOUR,
      idToken: "new",
    };

    expect(sessionDeadline(refreshed)).toBe(
      sessionDeadline(sessionFor("superadmin")),
    );
  });
});

describe("isSessionExpired", () => {
  it("honours a superadmin until four hours after sign-in, and not a moment longer", () => {
    vi.setSystemTime(SIGNED_IN_AT + 4 * HOUR - 1);
    expect(isSessionExpired(sessionFor("superadmin"))).toBe(false);

    vi.setSystemTime(SIGNED_IN_AT + 4 * HOUR);
    expect(isSessionExpired(sessionFor("superadmin"))).toBe(true);
  });

  it("still honours a customer after four hours, until a day", () => {
    vi.setSystemTime(SIGNED_IN_AT + 5 * HOUR);
    expect(isSessionExpired(sessionFor("gold"))).toBe(false);

    vi.setSystemTime(SIGNED_IN_AT + 24 * HOUR);
    expect(isSessionExpired(sessionFor("gold"))).toBe(true);
  });

  it("applies to a session signed in before the change, and to an account promoted since", () => {
    // Both look like a normal one-day session with the role now set to superadmin.
    vi.setSystemTime(SIGNED_IN_AT + 6 * HOUR);

    expect(isSessionExpired(sessionFor("superadmin"))).toBe(true);
    expect(isSessionExpired(sessionFor("silver"))).toBe(false);
  });

  it("treats a session with no deadline as expired", () => {
    expect(isSessionExpired(null)).toBe(true);
    expect(isSessionExpired({ user: user("superadmin") })).toBe(true);
  });

  it("never expires the dev auth bypass session, whatever its role", () => {
    vi.setSystemTime(SIGNED_IN_AT + 400 * 24 * HOUR);

    expect(
      isSessionExpired({
        absoluteExpiresAt: Number.MAX_SAFE_INTEGER,
        user: user("superadmin"),
      }),
    ).toBe(false);
  });
});
