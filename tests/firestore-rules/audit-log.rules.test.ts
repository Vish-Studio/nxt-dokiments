import { readFileSync } from "node:fs";
import path from "node:path";

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

let env: RulesTestEnvironment;

const ADMIN = "admin-uid";
const OTHER_ADMIN = "other-admin-uid";
const ALICE = "alice-uid";

const adminDb = () => env.authenticatedContext(ADMIN).firestore();
const aliceDb = () => env.authenticatedContext(ALICE).firestore();
const anonymousDb = () => env.unauthenticatedContext().firestore();

const entry = (overrides: Record<string, unknown> = {}) => ({
  action: "Viewed accounts",
  adminName: "Admin",
  adminUid: ADMIN,
  area: "Users",
  at: Timestamp.now(),
  isDestructive: false,
  method: "GET",
  target: "All",
  ...overrides,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-dokiments-rules-audit-log",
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
    await setDoc(doc(db, `users/${ADMIN}`), { displayName: "Admin", email: "admin@x.test", role: "superadmin" });
    await setDoc(doc(db, `users/${OTHER_ADMIN}`), { displayName: "Other", email: "other@x.test", role: "superadmin" });
    await setDoc(doc(db, `users/${ALICE}`), { displayName: "Alice", email: "alice@x.test", role: "gold" });
    await setDoc(doc(db, "auditLog/existing"), entry());
  });
});

describe("audit log reads", () => {
  it("lets a superadmin read and list entries", async () => {
    await assertSucceeds(getDoc(doc(adminDb(), "auditLog/existing")));
    await assertSucceeds(getDocs(collection(adminDb(), "auditLog")));
  });

  it("refuses a customer and a signed-out visitor", async () => {
    await assertFails(getDocs(collection(aliceDb(), "auditLog")));
    await assertFails(getDoc(doc(aliceDb(), "auditLog/existing")));
    await assertFails(getDocs(collection(anonymousDb(), "auditLog")));
  });
});

describe("audit log writes", () => {
  const scheduled = (overrides: Record<string, unknown> = {}) =>
    entry({
      action: "Scheduled invoice run: 12 sent",
      adminName: "Scheduled invoice send",
      adminUid: "system:invoice-scheduler",
      area: "Invoices",
      method: "SCHEDULED",
      target: "run_dec",
      ...overrides,
    });

  it("lets a superadmin token record the scheduler's entry", async () => {
    await assertSucceeds(setDoc(doc(adminDb(), "auditLog/new"), scheduled()));
  });

  it.each([
    ["another area", { area: "Users" }],
    ["an action that is not a scheduled run", { action: "Deleted account" }],
    ["a person's name on the scheduler's uid", { adminName: "Anthony" }],
    ["a destructive flag", { isDestructive: true }],
    ["the scheduled method under a person's uid", { adminUid: ADMIN, adminName: "Admin" }],
  ])("refuses the scheduler shape with %s", async (_label, overrides) => {
    await assertFails(setDoc(doc(adminDb(), "auditLog/new"), scheduled(overrides)));
  });

  it("refuses the scheduler's entry from a customer", async () => {
    await assertFails(setDoc(doc(aliceDb(), "auditLog/new"), scheduled()));
  });

  it("refuses the SCHEDULED method on a normal entry", async () => {
    await assertFails(setDoc(doc(adminDb(), "auditLog/new"), entry({ method: "SCHEDULED" })));
  });

  it("lets a superadmin record their own action", async () => {
    await assertSucceeds(setDoc(doc(adminDb(), "auditLog/new"), entry()));
  });

  it("refuses an entry written in another administrator's name", async () => {
    await assertFails(
      setDoc(doc(adminDb(), "auditLog/new"), entry({ adminUid: OTHER_ADMIN })),
    );
  });

  it("refuses a customer", async () => {
    await assertFails(
      setDoc(doc(aliceDb(), "auditLog/new"), entry({ adminUid: ALICE })),
    );
  });

  it.each([
    ["an extra field such as a request body", { body: "secret" }],
    ["an unknown area", { area: "Billing" }],
    ["an unknown method", { method: "TRACE" }],
    ["a non-timestamp time", { at: "yesterday" }],
    ["an oversized target", { target: "x".repeat(301) }],
  ])("refuses an entry with %s", async (_label, overrides) => {
    await assertFails(setDoc(doc(adminDb(), "auditLog/new"), entry(overrides)));
  });

  it("refuses to edit or delete an entry, even for a superadmin", async () => {
    await assertFails(updateDoc(doc(adminDb(), "auditLog/existing"), { action: "Nothing" }));
    await assertFails(deleteDoc(doc(adminDb(), "auditLog/existing")));
  });
});
