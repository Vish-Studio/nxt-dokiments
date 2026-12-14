import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  flag: { enabled: true },
  session: { user: { role: "superadmin" } } as { user?: { role: string } },
}));

vi.mock("@/lib/admin/feature-flag", () => ({
  get adminPortalEnabled() {
    return mocks.flag.enabled;
  },
}));
vi.mock("next/headers", () => ({ cookies: async () => ({}) }));
vi.mock("iron-session", () => ({ getIronSession: async () => mocks.session }));
vi.mock("@/lib/session", () => ({
  isSessionExpired: () => false,
  sessionOptions: {},
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const { requireSuperadmin } = await import("@/lib/admin/require-superadmin");

afterEach(() => {
  mocks.flag.enabled = true;
  mocks.session = { user: { role: "superadmin" } };
});

describe("requireSuperadmin", () => {
  it("lets a superadmin in while the portal is on", async () => {
    await expect(requireSuperadmin()).resolves.toBeUndefined();
  });

  it("answers 404 even to a superadmin while the portal is off", async () => {
    mocks.flag.enabled = false;

    await expect(requireSuperadmin()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("answers 404 to a customer or a signed-out visitor", async () => {
    mocks.session = { user: { role: "gold" } };
    await expect(requireSuperadmin()).rejects.toThrow("NEXT_NOT_FOUND");

    mocks.session = {};
    await expect(requireSuperadmin()).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
