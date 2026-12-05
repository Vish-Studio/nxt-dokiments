import { readFileSync } from "node:fs";
import path from "node:path";

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { collection, doc, getCountFromServer, getDoc, getDocs, limit, orderBy, query, setDoc, Timestamp, where } from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

let env: RulesTestEnvironment;

const ADMIN = "admin-uid";
const ALICE = "alice-uid";
const SUBSCRIBER = "b".repeat(64);

const adminDb = () => env.authenticatedContext(ADMIN).firestore();
const aliceDb = () => env.authenticatedContext(ALICE).firestore();
const anonymousDb = () => env.unauthenticatedContext().firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-dokiments-rules-admin",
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
    await setDoc(doc(db, `users/${ALICE}`), { displayName: "Alice", email: "alice@x.test", role: "gold" });
    await setDoc(doc(db, `newsletter/${SUBSCRIBER}`), {
      createdAt: Timestamp.now(),
      email: "reader@x.test",
      status: "subscribed",
    });
  });
});

describe("newsletter reads", () => {
  it("lets a superadmin list subscribers", async () => {
    await assertSucceeds(getDocs(collection(adminDb(), "newsletter")));
  });

  it("refuses a paying customer", async () => {
    await assertFails(getDocs(collection(aliceDb(), "newsletter")));
    await assertFails(getDoc(doc(aliceDb(), `newsletter/${SUBSCRIBER}`)));
  });

  it("refuses a signed-out visitor", async () => {
    await assertFails(getDocs(collection(anonymousDb(), "newsletter")));
  });
});

describe("users list", () => {
  it("lets a superadmin list every account", async () => {
    await assertSucceeds(getDocs(collection(adminDb(), "users")));
  });

  it("refuses a customer listing everyone", async () => {
    await assertFails(getDocs(collection(aliceDb(), "users")));
  });

  it("lets a superadmin query the paying plans, and refuses a customer", async () => {
    const paying = (db: ReturnType<typeof adminDb>) =>
      query(collection(db, "users"), where("role", "in", ["silver", "gold"]));

    await assertSucceeds(getDocs(paying(adminDb())));
    await assertFails(getDocs(paying(aliceDb())));
  });

  it("lets a superadmin query just the administrators, and refuses a customer", async () => {
    const administrators = (db: ReturnType<typeof adminDb>) =>
      query(collection(db, "users"), where("role", "==", "superadmin"));

    await assertSucceeds(getDocs(administrators(adminDb())));
    await assertFails(getDocs(administrators(aliceDb())));
  });
});

describe("users count", () => {
  it("lets a superadmin page accounts by creation date, and refuses a customer", async () => {
    const newest = (db: ReturnType<typeof adminDb>) =>
      query(collection(db, "users"), orderBy("createdAt", "desc"), limit(51));

    await assertSucceeds(getDocs(newest(adminDb())));
    await assertFails(getDocs(newest(aliceDb())));
  });

  it("lets a superadmin count accounts, by plan and by sign-up date", async () => {
    const users = (db: ReturnType<typeof adminDb>) => collection(db, "users");

    expect((await assertSucceeds(getCountFromServer(users(adminDb())))).data().count).toBe(2);
    await assertSucceeds(getCountFromServer(query(users(adminDb()), where("role", "==", "gold"))));
    await assertSucceeds(
      getCountFromServer(query(users(adminDb()), where("createdAt", ">=", Timestamp.fromMillis(0)))),
    );
  });

  it("refuses a customer counting everyone", async () => {
    await assertFails(getCountFromServer(collection(aliceDb(), "users")));
  });
});

describe("feedback list", () => {
  it("lets a superadmin read feedback and refuses a customer", async () => {
    await assertSucceeds(getDocs(collection(adminDb(), "feedback")));
    await assertFails(getDocs(collection(aliceDb(), "feedback")));
  });

  it("lets a superadmin query one account's feedback, and refuses another customer", async () => {
    const forAlice = (db: ReturnType<typeof adminDb>) =>
      query(collection(db, "feedback"), where("uid", "==", ALICE));

    await assertSucceeds(getDocs(forAlice(adminDb())));
    await assertFails(getDocs(forAlice(env.authenticatedContext("mallory-uid").firestore())));
  });
});
