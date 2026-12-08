import { describe, expect, it } from "vitest";

import { readApiError, TOO_MANY_REQUESTS_MESSAGE } from "./read-api-error";

describe("readApiError", () => {
  it("gives a friendly message for a 429 whose body is not JSON", async () => {
    const response = new Response("<html>Too Many Requests</html>", {
      status: 429,
    });

    expect(await readApiError(response, "Unable to sign in.")).toBe(
      TOO_MANY_REQUESTS_MESSAGE,
    );
  });

  it("uses Retry-After for the wait, rounded up to whole minutes", async () => {
    const wait = (seconds: string) =>
      readApiError(
        new Response("{}", {
          headers: { "Retry-After": seconds },
          status: 429,
        }),
        "x",
      );

    expect(await wait("30")).toBe(
      "Too many attempts. Please try again in 1 minute.",
    );
    expect(await wait("61")).toBe(
      "Too many attempts. Please try again in 2 minutes.",
    );
    expect(await wait("soon")).toBe(TOO_MANY_REQUESTS_MESSAGE);
  });

  it("uses the route's own error message for other failures", async () => {
    const response = Response.json(
      { error: "The email or password is incorrect." },
      { status: 401 },
    );

    expect(await readApiError(response, "Unable to sign in.")).toBe(
      "The email or password is incorrect.",
    );
  });

  it("falls back when the body is not JSON or has no usable error", async () => {
    expect(
      await readApiError(
        new Response("Bad gateway", { status: 502 }),
        "Unable to sign in.",
      ),
    ).toBe("Unable to sign in.");
    expect(
      await readApiError(
        Response.json({ error: 42 }, { status: 500 }),
        "Unable to sign in.",
      ),
    ).toBe("Unable to sign in.");
    expect(
      await readApiError(
        Response.json({ error: "" }, { status: 500 }),
        "Unable to sign in.",
      ),
    ).toBe("Unable to sign in.");
  });
});
