import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CSRF_HEADER } from "./api-fetch";
import { apiUpload } from "./api-upload";

/** A stand-in for `document`, whose cookies a test can change mid-request. */
const page = { cookie: "" };

type Reply =
  | {
      /** Cookie the "server" sets before answering. */
      setCookie?: string;
      status: number;
      text?: string;
    }
  | "network";

let replies: Reply[];
let sent: { headers: Record<string, string>; method: string; path: string }[];

class FakeXhr {
  headers: Record<string, string> = {};
  method = "";
  onabort: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onload: (() => void) | null = null;
  path = "";
  responseText = "";
  status = 0;
  upload: { onprogress: ((event: ProgressEvent) => void) | null } = {
    onprogress: null,
  };

  open(method: string, path: string) {
    this.method = method;
    this.path = path;
  }

  send() {
    sent.push({ headers: this.headers, method: this.method, path: this.path });
    const reply = replies.shift() ?? { status: 200 };

    queueMicrotask(() => {
      this.upload.onprogress?.({
        lengthComputable: true,
        loaded: 30,
        total: 50,
      } as ProgressEvent);
      if (reply === "network") {
        this.onerror?.();
        return;
      }
      if (reply.setCookie) page.cookie = reply.setCookie;
      this.status = reply.status;
      this.responseText = reply.text ?? "";
      this.onload?.();
    });
  }

  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
}

const upload = (onProgress?: (percent: number) => void) =>
  apiUpload("/api/branding/logo", {
    body: new FormData(),
    method: "PUT",
    onProgress,
  });

beforeEach(() => {
  page.cookie = "";
  replies = [];
  sent = [];
  vi.stubGlobal("document", page);
  vi.stubGlobal("XMLHttpRequest", FakeXhr);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apiUpload", () => {
  it("reports progress and resolves the parsed body", async () => {
    replies = [{ status: 200, text: '{"branding":{"updatedAt":1}}' }];
    const onProgress = vi.fn();

    const response = await upload(onProgress);

    expect(onProgress).toHaveBeenCalledWith(60);
    expect(response.ok).toBe(true);
    expect(await response.json()).toEqual({ branding: { updatedAt: 1 } });
    expect(sent[0]).toMatchObject({
      method: "PUT",
      path: "/api/branding/logo",
    });
  });

  it("adds the CSRF header when the cookie exists", async () => {
    page.cookie = "XSRF-TOKEN=abc";

    await upload();

    expect(sent[0].headers[CSRF_HEADER]).toBe("abc");
  });

  it("sends again once when a 403 sets the cookie", async () => {
    replies = [{ setCookie: "XSRF-TOKEN=fresh", status: 403 }, { status: 200 }];

    const response = await upload();

    expect(sent).toHaveLength(2);
    expect(sent[0].headers[CSRF_HEADER]).toBeUndefined();
    expect(sent[1].headers[CSRF_HEADER]).toBe("fresh");
    expect(response.status).toBe(200);
  });

  it("returns a 403 as it is when it had a token or no cookie arrives", async () => {
    replies = [{ status: 403 }];
    expect((await upload()).status).toBe(403);
    expect(sent).toHaveLength(1);

    page.cookie = "XSRF-TOKEN=abc";
    replies = [{ setCookie: "XSRF-TOKEN=other", status: 403 }];
    expect((await upload()).status).toBe(403);
    expect(sent).toHaveLength(2);
  });

  it("resolves an error status without throwing, with a null body when it isn't JSON", async () => {
    replies = [{ status: 500, text: "<html>" }];

    const response = await upload();

    expect(response.ok).toBe(false);
    expect(await response.json()).toBeNull();
  });

  it("rejects on a network failure", async () => {
    replies = ["network"];

    await expect(upload()).rejects.toThrow("Network request failed");
  });
});
