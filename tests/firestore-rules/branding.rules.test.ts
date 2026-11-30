import { readFileSync } from "node:fs";
import path from "node:path";

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, setDoc, Timestamp } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

let env: RulesTestEnvironment;

const ALICE = "alice";
const EVE = "eve";
const FILE = "AbCdEfGhIjKlMnOpQrSt_-.png";

const aliceDb = () => env.authenticatedContext(ALICE).firestore();
const eveDb = () => env.authenticatedContext(EVE).firestore();

const logo = (overrides: Record<string, unknown> = {}) => ({
  contentType: "image/png",
  height: 300,
  path: `branding/${ALICE}/${FILE}`,
  url: `/logos/${ALICE}/${FILE}`,
  width: 770,
  ...overrides,
});

const record = (overrides: Record<string, unknown> = {}) => ({
  logo: logo(),
  logoFile: {
    name: "kestrel.png",
    sizeBytes: 20_000,
    uploadedAt: Timestamp.now(),
  },
  updatedAt: Timestamp.now(),
  ...overrides,
});

const profilePath = (uid = ALICE, id = "profile") =>
  `users/${uid}/branding/${id}`;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    firestore: {
      rules: readFileSync(path.join(process.cwd(), "firestore.rules"), "utf8"),
    },
    projectId: "demo-dokiments-rules-branding",
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

describe("branding: who can read and write", () => {
  it("lets the owner write and read their record", async () => {
    await assertSucceeds(setDoc(doc(aliceDb(), profilePath()), record()));
    await assertSucceeds(getDoc(doc(aliceDb(), profilePath())));
  });

  it("refuses another user both ways", async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), profilePath()), record());
    });

    await assertFails(getDoc(doc(eveDb(), profilePath())));
    await assertFails(setDoc(doc(eveDb(), profilePath()), record()));
  });

  it("only allows the record called profile", async () => {
    await assertFails(
      setDoc(doc(aliceDb(), profilePath(ALICE, "other")), record()),
    );
  });

  it("lets the owner clear the logo but never delete the record", async () => {
    await assertSucceeds(setDoc(doc(aliceDb(), profilePath()), record()));
    await assertSucceeds(
      setDoc(doc(aliceDb(), profilePath()), { updatedAt: Timestamp.now() }),
    );
    await assertFails(deleteDoc(doc(aliceDb(), profilePath())));
  });
});

describe("branding: the upload count", () => {
  it("accepts the upload count and refuses a malformed one", async () => {
    await assertSucceeds(
      setDoc(
        doc(aliceDb(), profilePath()),
        record({ uploads: { count: 3, windowStartedAt: Timestamp.now() } }),
      ),
    );
    await assertFails(
      setDoc(
        doc(aliceDb(), profilePath()),
        record({ uploads: { count: -1, windowStartedAt: Timestamp.now() } }),
      ),
    );
    await assertFails(
      setDoc(
        doc(aliceDb(), profilePath()),
        record({
          uploads: { count: 1, extra: true, windowStartedAt: Timestamp.now() },
        }),
      ),
    );
  });
});

describe("branding: the logo's shape", () => {
  it("refuses an extra field", async () => {
    await assertFails(
      setDoc(doc(aliceDb(), profilePath()), record({ accent: "#000000" })),
    );
  });

  it("refuses a logo in another user's Storage folder", async () => {
    await assertFails(
      setDoc(
        doc(aliceDb(), profilePath()),
        record({
          logo: logo({
            path: `branding/${EVE}/${FILE}`,
            url: `/logos/${EVE}/${FILE}`,
          }),
        }),
      ),
    );
  });

  it("refuses a URL that disagrees with the path", async () => {
    await assertFails(
      setDoc(
        doc(aliceDb(), profilePath()),
        record({ logo: logo({ url: "https://example.com/logo.png" }) }),
      ),
    );
  });

  it("refuses an SVG type and sizes outside 1 to 2,000 px", async () => {
    for (const bad of [
      { contentType: "image/svg+xml" },
      { width: 0 },
      { height: 2001 },
    ]) {
      await assertFails(
        setDoc(doc(aliceDb(), profilePath()), record({ logo: logo(bad) })),
      );
    }
  });

  it("refuses a file size over 1 MB", async () => {
    await assertFails(
      setDoc(
        doc(aliceDb(), profilePath()),
        record({
          logoFile: {
            name: "big.png",
            sizeBytes: 1_048_577,
            uploadedAt: Timestamp.now(),
          },
        }),
      ),
    );
  });
});
