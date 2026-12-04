import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/errors";
import { assertSameOrigin } from "@/lib/api/same-origin";

const build = (method: string, headers: Record<string, string> = {}) =>
  new Request("https://www.dokiments.com/api/admin/invoices", {
    headers: { host: "www.dokiments.com", ...headers },
    method,
  });

describe("assertSameOrigin", () => {
  it("lets reads through without an Origin", () => {
    expect(() => assertSameOrigin(build("GET"))).not.toThrow();
  });

  it("accepts a same-origin write", () => {
    expect(() =>
      assertSameOrigin(build("POST", { origin: "https://www.dokiments.com" })),
    ).not.toThrow();
  });

  it("prefers the forwarded host behind a proxy", () => {
    expect(() =>
      assertSameOrigin(
        build("PUT", {
          "x-forwarded-host": "www.dokiments.com",
          host: "internal:3000",
          origin: "https://www.dokiments.com",
        }),
      ),
    ).not.toThrow();
  });

  it.each([
    ["a foreign origin", { origin: "https://evil.example" }],
    ["a missing origin", {}],
    ["a malformed origin", { origin: "not a url" }],
  ])("refuses a write with %s", (_label, headers) => {
    try {
      assertSameOrigin(build("POST", headers));
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(403);
    }
  });
});
