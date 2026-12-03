import { readFileSync } from "node:fs";
import path from "node:path";

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

let env: RulesTestEnvironment;

const ALICE = "alice";
const EVE = "eve";
const FILE = "AbCdEfGhIjKlMnOpQrSt_-.png";
const OTHER_FILE = "ZyXwVuTsRqPoNmLkJiHg_-.png";

const aliceDb = () => env.authenticatedContext(ALICE).firestore();
const eveDb = () => env.authenticatedContext(EVE).firestore();

const logo = (owner = ALICE, file = FILE) => ({
  contentType: "image/png",
  height: 300,
  path: `branding/${owner}/${file}`,
  url: `/logos/${owner}/${file}`,
  width: 770,
});

const documentData = (extra: Record<string, unknown> = {}) => ({
  name: "Invoice for Acme",
  templateId: "standard-invoice",
  values: { title: "Invoice" },
  ...extra,
});

const documentPath = (uid = ALICE) => `users/${uid}/documents/doc-1`;

/** Seeds a document without rules, as the server would have written it. */
const seed = async (extra: Record<string, unknown> = {}) => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), documentPath()), documentData(extra));
  });
};

beforeAll(async () => {
  env = await initializeTestEnvironment({
    firestore: {
      rules: readFileSync(path.join(process.cwd(), "firestore.rules"), "utf8"),
    },
    projectId: "demo-dokiments-rules-documents",
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

describe("users/{uid}/documents: create", () => {
  it("lets the owner create a document with or without a logo", async () => {
    await assertSucceeds(
      setDoc(doc(aliceDb(), documentPath()), documentData()),
    );
    await assertSucceeds(
      setDoc(
        doc(aliceDb(), `users/${ALICE}/documents/doc-2`),
        documentData({ branding: { logo: logo() } }),
      ),
    );
  });

  it("refuses another user's document", async () => {
    await assertFails(setDoc(doc(eveDb(), documentPath()), documentData()));
  });

  it("refuses a logo from another account's folder", async () => {
    await assertFails(
      setDoc(
        doc(aliceDb(), documentPath()),
        documentData({ branding: { logo: logo(EVE) } }),
      ),
    );
  });

  it("refuses extra branding keys and a malformed logo", async () => {
    await assertFails(
      setDoc(
        doc(aliceDb(), documentPath()),
        documentData({ branding: { accent: "#ff0000", logo: logo() } }),
      ),
    );
    await assertFails(
      setDoc(
        doc(aliceDb(), documentPath()),
        documentData({
          branding: { logo: { ...logo(), url: "https://evil.example/x.png" } },
        }),
      ),
    );
    await assertFails(
      setDoc(doc(aliceDb(), documentPath()), documentData({ branding: {} })),
    );
  });
});

describe("users/{uid}/documents: update", () => {
  it("still lets the owner change the name and values", async () => {
    await seed({ branding: { logo: logo() } });

    await assertSucceeds(
      updateDoc(doc(aliceDb(), documentPath()), {
        name: "Renamed",
        values: { title: "Changed" },
      }),
    );
  });

  it("lets the owner show or hide the logo, as a boolean only", async () => {
    await seed({ branding: { logo: logo() } });

    await assertSucceeds(
      updateDoc(doc(aliceDb(), documentPath()), { showLogo: false }),
    );
    await assertFails(
      updateDoc(doc(aliceDb(), documentPath()), { showLogo: "no" }),
    );
  });

  it("refuses adding, changing or removing the logo", async () => {
    await seed();
    await assertFails(
      updateDoc(doc(aliceDb(), documentPath()), {
        branding: { logo: logo() },
      }),
    );

    await seed({ branding: { logo: logo() } });
    await assertFails(
      updateDoc(doc(aliceDb(), documentPath()), {
        branding: { logo: logo(ALICE, OTHER_FILE) },
      }),
    );
    await assertFails(setDoc(doc(aliceDb(), documentPath()), documentData()));
  });
});

describe("users/{uid}/documents: read and delete", () => {
  it("are the owner's only", async () => {
    await seed({ branding: { logo: logo() } });

    await assertSucceeds(getDoc(doc(aliceDb(), documentPath())));
    await assertFails(getDoc(doc(eveDb(), documentPath())));
    await assertFails(deleteDoc(doc(eveDb(), documentPath())));
    await assertSucceeds(deleteDoc(doc(aliceDb(), documentPath())));
  });
});
