import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getFirestoreDocument: vi.fn(),
  patchFirestoreDocument: vi.fn(),
}));

vi.mock("@/lib/firebase/server-firestore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/firebase/server-firestore")>()),
  getFirestoreDocument: mocks.getFirestoreDocument,
  patchFirestoreDocument: mocks.patchFirestoreDocument,
}));

const {
  clearLogo,
  getBranding,
  parseBrandingLogo,
  saveLogo,
  toBrandingLogoValue,
} = await import("./server-branding");

const session = { idToken: "token-1", user: { uid: "user1" } } as Parameters<
  typeof getBranding
>[0];
const logo = {
  contentType: "image/png" as const,
  height: 300,
  path: "branding/user1/AbCdEfGhIjKlMnOpQrSt_-.png",
  url: "/logos/user1/AbCdEfGhIjKlMnOpQrSt_-.png",
  width: 770,
};

beforeEach(() => {
  mocks.getFirestoreDocument.mockReset();
  mocks.patchFirestoreDocument.mockReset().mockResolvedValue({});
});

describe("getBranding", () => {
  it("has no logo when the record doesn't exist", async () => {
    mocks.getFirestoreDocument.mockResolvedValue(null);

    expect(await getBranding(session)).toEqual({ updatedAt: 0 });
    expect(mocks.getFirestoreDocument).toHaveBeenCalledWith(
      "users/user1/branding/profile",
      "token-1",
    );
  });

  it("reads a stored logo and its file facts", async () => {
    mocks.getFirestoreDocument.mockResolvedValue({
      fields: {
        logo: toBrandingLogoValue(logo),
        logoFile: {
          mapValue: {
            fields: {
              name: { stringValue: "kestrel.png" },
              sizeBytes: { integerValue: "20000" },
              uploadedAt: { timestampValue: "2026-11-29T10:00:00.000Z" },
            },
          },
        },
        updatedAt: { timestampValue: "2026-11-29T10:00:00.000Z" },
      },
    });

    expect(await getBranding(session)).toEqual({
      logo,
      logoFile: {
        name: "kestrel.png",
        sizeBytes: 20_000,
        uploadedAt: Date.parse("2026-11-29T10:00:00.000Z"),
      },
      updatedAt: Date.parse("2026-11-29T10:00:00.000Z"),
    });
  });
});

describe("parseBrandingLogo", () => {
  it("drops a stored logo that doesn't match the schema", () => {
    expect(
      parseBrandingLogo(
        toBrandingLogoValue({
          ...logo,
          contentType: "image/svg+xml" as "image/png",
        }),
      ),
    ).toBeUndefined();
    expect(parseBrandingLogo(undefined)).toBeUndefined();
  });
});

describe("saveLogo and clearLogo", () => {
  it("writes the logo fields only, through the three-field mask", async () => {
    await saveLogo(session, {
      logo,
      logoFile: { name: "kestrel.png", sizeBytes: 20_000, uploadedAt: 1 },
    });

    const [path, fields, token, mask] =
      mocks.patchFirestoreDocument.mock.calls[0];
    expect(path).toBe("users/user1/branding/profile");
    expect(Object.keys(fields).sort()).toEqual([
      "logo",
      "logoFile",
      "updatedAt",
    ]);
    expect(token).toBe("token-1");
    expect(mask).toEqual(["logo", "logoFile", "updatedAt"]);
  });

  it("clears the logo with the same mask and no logo fields in the body", async () => {
    expect(await clearLogo(session)).toEqual({ updatedAt: expect.any(Number) });

    const [, fields, , mask] = mocks.patchFirestoreDocument.mock.calls[0];
    expect(Object.keys(fields)).toEqual(["updatedAt"]);
    expect(mask).toEqual(["logo", "logoFile", "updatedAt"]);
  });
});
