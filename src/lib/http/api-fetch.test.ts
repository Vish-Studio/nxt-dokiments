import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { apiFetch, CSRF_HEADER, readCookie } from "./api-fetch";

/** A stand-in for `document`, whose cookies a test can change mid-request. */
const page = { cookie: "" };

const fetchMock = vi.fn<typeof fetch>();

/** The headers the nth call to `fetch` was made with. */
const headersOf = (call: number) =>
  new Headers(fetchMock.mock.calls[call]?.[1]?.headers);

beforeEach(() => {
  page.cookie = "";
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
  vi.stubGlobal("document", page);
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("readCookie", () => {
  it("reads one cookie among several, decoded", () => {
    page.cookie = "a=1; XSRF-TOKEN=abc%3D; b=2";

    expect(readCookie("XSRF-TOKEN")).toBe("abc=");
    expect(readCookie("missing")).toBeUndefined();
  });

  it("reads nothing without a document", () => {
    vi.stubGlobal("document", undefined);

    expect(readCookie("XSRF-TOKEN")).toBeUndefined();
  });
});

describe("apiFetch", () => {
  it("sends no token with a request that changes nothing", async () => {
    page.cookie = "XSRF-TOKEN=token-1";

    await apiFetch("/api/clients");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(headersOf(0).has(CSRF_HEADER)).toBe(false);
  });

  it("sends the token with a change, keeping the other headers", async () => {
    page.cookie = "XSRF-TOKEN=token-1";

    await apiFetch("/api/clients", {
      body: "{}",
      headers: { "Content-Type": "application/json" },
      method: "post",
    });

    expect(headersOf(0).get(CSRF_HEADER)).toBe("token-1");
    expect(headersOf(0).get("Content-Type")).toBe("application/json");
  });

  it("sends a change without a token while there is none", async () => {
    await apiFetch("/api/clients/c1", { method: "DELETE" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(headersOf(0).has(CSRF_HEADER)).toBe(false);
  });

  it("sends a refused change again once, with the token it was given", async () => {
    fetchMock.mockImplementationOnce(async () => {
      // The Java API sets the token on the same answer that refuses the request.
      page.cookie = "XSRF-TOKEN=token-2";
      return new Response(null, { status: 403 });
    });

    const response = await apiFetch("/api/auth/sign-in", {
      body: '{"email":"a@b.co"}',
      method: "POST",
    });

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(headersOf(1).get(CSRF_HEADER)).toBe("token-2");
    expect(fetchMock.mock.calls[1]?.[1]?.body).toBe('{"email":"a@b.co"}');
  });

  it("returns a 403 as it is when no token arrived with it", async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 403 }));

    const response = await apiFetch("/api/documents", { method: "POST" });

    expect(response.status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns a 403 as it is when the token was already sent", async () => {
    page.cookie = "XSRF-TOKEN=token-1";
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 403 }));

    const response = await apiFetch("/api/documents", { method: "POST" });

    expect(response.status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
