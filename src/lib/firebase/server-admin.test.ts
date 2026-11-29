import { generateKeyPairSync } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  getAdminAccessToken,
  getServiceAccount,
  hasAdminConfig,
  resetAdminAccessTokenCache,
} from "./server-admin";

const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  privateKeyEncoding: { format: "pem", type: "pkcs8" },
  publicKeyEncoding: { format: "pem", type: "spki" },
});

const keyFile = JSON.stringify({
  client_email: "push@demo.iam.gserviceaccount.com",
  private_key: privateKey,
});

beforeEach(() => {
  resetAdminAccessTokenCache();
  vi.stubEnv("FIRESTORE_EMULATOR_HOST", "");
  vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("getServiceAccount", () => {
  it("reads raw JSON", () => {
    vi.stubEnv("FIREBASE_SERVICE_ACCOUNT", keyFile);

    expect(getServiceAccount()?.clientEmail).toBe(
      "push@demo.iam.gserviceaccount.com",
    );
  });

  it("reads base64 JSON and restores escaped newlines", () => {
    vi.stubEnv(
      "FIREBASE_SERVICE_ACCOUNT",
      Buffer.from(
        JSON.stringify({
          client_email: "a@b.c",
          private_key: "line1\\nline2",
        }),
      ).toString("base64"),
    );

    expect(getServiceAccount()?.privateKey).toBe("line1\nline2");
  });

  it.each(["", "not json", "{}", '{"client_email":"a@b.c"}'])(
    "returns null for %j",
    (value) => {
      vi.stubEnv("FIREBASE_SERVICE_ACCOUNT", value);

      expect(getServiceAccount()).toBeNull();
    },
  );
});

describe("hasAdminConfig", () => {
  it("is false with neither a key nor an emulator", () => {
    vi.stubEnv("FIREBASE_SERVICE_ACCOUNT", "");

    expect(hasAdminConfig()).toBe(false);
  });

  it("is true with a key, or with an emulator", () => {
    vi.stubEnv("FIREBASE_SERVICE_ACCOUNT", keyFile);
    expect(hasAdminConfig()).toBe(true);

    vi.stubEnv("FIREBASE_SERVICE_ACCOUNT", "");
    vi.stubEnv("FIRESTORE_EMULATOR_HOST", "127.0.0.1:8080");
    expect(hasAdminConfig()).toBe(true);
  });

  it("is false on Production even if an emulator host leaks in", () => {
    vi.stubEnv("FIREBASE_SERVICE_ACCOUNT", "");
    vi.stubEnv("FIRESTORE_EMULATOR_HOST", "127.0.0.1:8080");
    vi.stubEnv("VERCEL_ENV", "production");

    expect(hasAdminConfig()).toBe(false);
  });
});

describe("getAdminAccessToken", () => {
  it("uses the emulator's admin token without credentials", async () => {
    vi.stubEnv("FIRESTORE_EMULATOR_HOST", "127.0.0.1:8080");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    expect(await getAdminAccessToken()).toBe("owner");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("exchanges a signed assertion and caches the token", async () => {
    vi.stubEnv("FIREBASE_SERVICE_ACCOUNT", keyFile);
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ access_token: "tok", expires_in: 3600 })),
    );
    vi.stubGlobal("fetch", fetchMock);

    expect(await getAdminAccessToken()).toBe("tok");
    expect(await getAdminAccessToken()).toBe("tok");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    const body = new URLSearchParams(String(init.body));
    expect(url).toBe("https://oauth2.googleapis.com/token");
    expect(body.get("grant_type")).toBe(
      "urn:ietf:params:oauth:grant-type:jwt-bearer",
    );
    const [header, claims] = body.get("assertion")!.split(".");
    expect(JSON.parse(Buffer.from(header, "base64url").toString())).toEqual({
      alg: "RS256",
      typ: "JWT",
    });
    expect(JSON.parse(Buffer.from(claims, "base64url").toString()).iss).toBe(
      "push@demo.iam.gserviceaccount.com",
    );
  });

  it("fails without leaking the response when Google rejects the key", async () => {
    vi.stubEnv("FIREBASE_SERVICE_ACCOUNT", keyFile);
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () => new Response('{"error":"secret detail"}', { status: 400 }),
      ),
    );

    await expect(getAdminAccessToken()).rejects.toThrow(
      "Service account token request failed (400).",
    );
  });

  it("fails clearly when nothing is configured", async () => {
    vi.stubEnv("FIREBASE_SERVICE_ACCOUNT", "");

    await expect(getAdminAccessToken()).rejects.toThrow(
      "No service account is configured.",
    );
  });
});
