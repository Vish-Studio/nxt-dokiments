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

const ADMIN = "admin-uid";
const ALICE = "alice-uid";
const CATALOG = "planCatalog/current";

const adminDb = () => env.authenticatedContext(ADMIN).firestore();
const aliceDb = () => env.authenticatedContext(ALICE).firestore();
const anonymousDb = () => env.unauthenticatedContext().firestore();

const plan = (id: string) => ({
  description: `${id} plan`,
  features: ["One"],
  hidden: false,
  id,
  name: id,
  price: "$0",
  variant: "default",
});

const catalog = (
  uid = ADMIN,
  plans = ["free", "silver", "gold"].map(plan),
) => ({
  plans,
  updatedAt: Timestamp.now(),
  updatedBy: uid,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-dokiments-rules-plans",
    firestore: {
      rules: readFileSync(path.join(process.cwd(), "firestore.rules"), "utf8"),
    },
  });
});

afterAll(async () => {
  await env.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, `users/${ADMIN}`), { role: "superadmin" });
    await setDoc(doc(db, `users/${ALICE}`), { role: "gold" });
    await setDoc(doc(db, CATALOG), catalog());
  });
});

describe("planCatalog/current", () => {
  it("can be read by anyone, signed out included", async () => {
    await assertSucceeds(getDoc(doc(anonymousDb(), CATALOG)));
    await assertSucceeds(getDoc(doc(aliceDb(), CATALOG)));
  });

  it("is written by a superadmin in their own name", async () => {
    await assertSucceeds(setDoc(doc(adminDb(), CATALOG), catalog()));
    await assertFails(setDoc(doc(adminDb(), CATALOG), catalog(ALICE)));
  });

  it("refuses customers and signed-out writes", async () => {
    await assertFails(setDoc(doc(aliceDb(), CATALOG), catalog(ALICE)));
    await assertFails(setDoc(doc(anonymousDb(), CATALOG), catalog()));
  });

  it("refuses too few plans, extra fields and other document IDs", async () => {
    await assertFails(
      setDoc(doc(adminDb(), CATALOG), catalog(ADMIN, [plan("free")])),
    );
    await assertFails(
      setDoc(doc(adminDb(), CATALOG), { ...catalog(), note: "x" }),
    );
    await assertFails(setDoc(doc(adminDb(), "planCatalog/other"), catalog()));
  });

  it("is never deleted", async () => {
    await assertFails(deleteDoc(doc(adminDb(), CATALOG)));
  });
});
