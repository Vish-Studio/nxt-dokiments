import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  flag: { enabled: true },
  runDueInvoiceRuns: vi.fn(),
  signInWithFirebase: vi.fn(),
}));

vi.mock("@/lib/admin/feature-flag", () => ({
  get adminPortalEnabled() {
    return mocks.flag.enabled;
  },
}));

vi.mock("@/lib/firebase/server-identity", () => ({
  signInWithFirebase: mocks.signInWithFirebase,
}));
vi.mock("@/lib/invoices/run-due-invoices", () => ({
  runDueInvoiceRuns: mocks.runDueInvoiceRuns,
}));

const { GET } = await import("@/app/api/cron/invoices/route");

const call = (authorization?: string) =>
  GET(
    new Request("http://localhost/api/cron/invoices", {
      headers: authorization ? { authorization } : {},
    }),
  );

beforeEach(() => {
  vi.stubEnv("BILLING_ACCOUNT_EMAIL", "billing@x.test");
  vi.stubEnv("BILLING_ACCOUNT_PASSWORD", "secret-password");
  vi.stubEnv("CRON_SECRET", "cron-secret");
  mocks.signInWithFirebase.mockResolvedValue({ idToken: "bot-token" });
  mocks.runDueInvoiceRuns.mockResolvedValue([]);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  mocks.flag.enabled = true;
});

describe("GET /api/cron/invoices", () => {
  it("sends nothing while the admin portal is switched off", async () => {
    mocks.flag.enabled = false;

    const response = await call("Bearer cron-secret");

    expect(response.status).toBe(404);
    expect(mocks.signInWithFirebase).not.toHaveBeenCalled();
    expect(mocks.runDueInvoiceRuns).not.toHaveBeenCalled();
  });

  it("runs the due invoices as the billing account", async () => {
    const response = await call("Bearer cron-secret");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ runs: [] });
    expect(mocks.signInWithFirebase).toHaveBeenCalledWith({
      email: "billing@x.test",
      password: "secret-password",
    });
    expect(mocks.runDueInvoiceRuns).toHaveBeenCalledWith(
      expect.objectContaining({ idToken: "bot-token" }),
    );
  });

  it("refuses a missing or wrong secret without signing in", async () => {
    expect((await call()).status).toBe(401);
    expect((await call("Bearer nope")).status).toBe(401);
    expect(mocks.signInWithFirebase).not.toHaveBeenCalled();
  });

  it("refuses everyone while no CRON_SECRET is set", async () => {
    vi.stubEnv("CRON_SECRET", "");

    expect((await call("Bearer ")).status).toBe(401);
    expect(mocks.runDueInvoiceRuns).not.toHaveBeenCalled();
  });

  it("answers 503 to the right secret while the billing account is not set", async () => {
    vi.stubEnv("BILLING_ACCOUNT_EMAIL", "");

    expect((await call("Bearer cron-secret")).status).toBe(503);
    expect(mocks.runDueInvoiceRuns).not.toHaveBeenCalled();
  });

  it("answers 503 when the billing account cannot sign in", async () => {
    mocks.signInWithFirebase.mockRejectedValue(new Error("INVALID_PASSWORD"));

    const response = await call("Bearer cron-secret");

    expect(response.status).toBe(503);
    expect(JSON.stringify(await response.json())).not.toContain(
      "INVALID_PASSWORD",
    );
  });
});
