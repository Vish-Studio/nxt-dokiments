import { beforeEach, describe, expect, it, vi } from "vitest";

const firestore = vi.hoisted(() => ({
  createFirestoreDocument: vi.fn(),
  getFirestoreDocument: vi.fn(),
  patchFirestoreDocumentIfUnchanged: vi.fn(),
}));

vi.mock("next/cache", () => ({
  unstable_cache: (fn: () => unknown) => fn,
}));
vi.mock("@/lib/firebase/server-config", () => ({
  hasServerFirebaseConfig: () => true,
}));
vi.mock("@/lib/firebase/server-firestore", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...firestore,
}));

import { ApiError } from "@/lib/api/errors";
import { FirestorePermissionDeniedError } from "@/lib/firebase/server-firestore";
import { defaultPricingPlans } from "@/lib/subscription/plans";

import {
  getPlanCatalog,
  getPublishedPlans,
  readStoredPlans,
  savePlanCatalog,
  toPlanCatalogFields,
} from "./server-plans";

const stored = (plans = defaultPricingPlans) => ({
  fields: toPlanCatalogFields(plans, "admin-uid"),
  updateTime: "2026-12-14T10:00:00.000Z",
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe("plan storage", () => {
  it("reads back exactly what it writes", () => {
    const plans = defaultPricingPlans.map((plan, index) =>
      index === 1 ? { ...plan, hidden: true } : plan,
    );
    expect(readStoredPlans(stored(plans))).toEqual(
      plans.map((plan) => ({ ...plan, hidden: Boolean(plan.hidden) })),
    );
  });

  it("ignores a document that fails validation", () => {
    const broken = stored(defaultPricingPlans.slice(1));
    expect(readStoredPlans(broken)).toBeNull();
    expect(readStoredPlans(null)).toBeNull();
  });
});

describe("getPlanCatalog", () => {
  it("falls back to the defaults before the first save", async () => {
    firestore.getFirestoreDocument.mockResolvedValue(null);
    await expect(getPlanCatalog("token")).resolves.toEqual({
      isDefault: true,
      plans: defaultPricingPlans,
      updateTime: null,
    });
  });
});

describe("savePlanCatalog", () => {
  it("creates the document on the first save", async () => {
    firestore.createFirestoreDocument.mockResolvedValue(stored());
    const result = await savePlanCatalog(
      defaultPricingPlans,
      null,
      "admin-uid",
      "token",
    );
    expect(firestore.createFirestoreDocument).toHaveBeenCalledWith(
      "planCatalog/current",
      expect.any(Object),
      "token",
    );
    expect(result.updateTime).toBe("2026-12-14T10:00:00.000Z");
  });

  it("refuses a save from an out-of-date list with 409", async () => {
    firestore.patchFirestoreDocumentIfUnchanged.mockResolvedValue(null);
    const save = savePlanCatalog(
      defaultPricingPlans,
      "2026-12-01T00:00:00.000Z",
      "admin-uid",
      "token",
    );
    await expect(save).rejects.toBeInstanceOf(ApiError);
    await expect(save).rejects.toMatchObject({ status: 409 });
  });
});

describe("getPublishedPlans", () => {
  it("leaves hidden plans out", async () => {
    firestore.getFirestoreDocument.mockResolvedValue(
      stored(
        defaultPricingPlans.map((plan) =>
          plan.id === "custom" ? { ...plan, hidden: true } : plan,
        ),
      ),
    );
    const plans = await getPublishedPlans();
    expect(plans.map((plan) => plan.id)).toEqual(["free", "silver", "gold"]);
  });

  it("shows the defaults when Firestore fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    firestore.getFirestoreDocument.mockRejectedValue(new Error("offline"));
    await expect(getPublishedPlans()).resolves.toEqual(defaultPricingPlans);
  });

  it("shows the defaults quietly while the rules refuse the read", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    firestore.getFirestoreDocument.mockRejectedValue(
      new FirestorePermissionDeniedError(
        "Missing or insufficient permissions.",
      ),
    );
    await expect(getPublishedPlans()).resolves.toEqual(defaultPricingPlans);
    expect(warn).toHaveBeenCalledOnce();
    expect(error).not.toHaveBeenCalled();
  });
});
