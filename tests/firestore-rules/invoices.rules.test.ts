import { readFileSync } from "node:fs";
import path from "node:path";

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";

let env: RulesTestEnvironment;

const ADMIN = "admin-uid";
const ALICE = "alice-uid";
const RUN = "invoiceRuns/monthly";
const SEND = `${RUN}/sends/2026-12-01_${ALICE}`;

const adminDb = () => env.authenticatedContext(ADMIN).firestore();
const aliceDb = () => env.authenticatedContext(ALICE).firestore();
const anonymousDb = () => env.unauthenticatedContext().firestore();

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-dokiments-rules-invoices",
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
    await setDoc(doc(db, `users/${ADMIN}`), {
      displayName: "Admin",
      email: "admin@x.test",
      role: "superadmin",
    });
    await setDoc(doc(db, `users/${ALICE}`), {
      displayName: "Alice",
      email: "alice@x.test",
      role: "gold",
    });
    await setDoc(doc(db, RUN), {
      name: "Monthly subscriptions",
      state: "published",
    });
    await setDoc(doc(db, SEND), {
      issueDay: "2026-12-01",
      status: "sent",
      uid: ALICE,
    });
  });
});

describe("invoice runs", () => {
  it("lets a superadmin read, create and update runs", async () => {
    await assertSucceeds(getDoc(doc(adminDb(), RUN)));
    await assertSucceeds(
      setDoc(doc(adminDb(), "invoiceRuns/new"), {
        name: "New",
        state: "draft",
      }),
    );
    await assertSucceeds(updateDoc(doc(adminDb(), RUN), { state: "draft" }));
  });

  it("never deletes a run, even for a superadmin", async () => {
    await assertFails(deleteDoc(doc(adminDb(), RUN)));
  });

  it("refuses customers and signed-out visitors", async () => {
    await assertFails(getDoc(doc(aliceDb(), RUN)));
    await assertFails(
      setDoc(doc(aliceDb(), "invoiceRuns/mine"), { name: "Mine" }),
    );
    await assertFails(getDoc(doc(anonymousDb(), RUN)));
  });
});

describe("invoice sends", () => {
  it("lets a superadmin claim a send, as pending and named after its day and account", async () => {
    await assertSucceeds(
      setDoc(doc(adminDb(), `${RUN}/sends/2026-12-01_other`), {
        amount: "$12.00",
        attempts: 1,
        invoiceNumber: "DOK-202612-ABCDEF01",
        issueDay: "2026-12-01",
        plan: "silver",
        status: "pending",
        uid: "other",
      }),
    );
  });

  it("refuses a claim that is already final, misnamed or carries extra fields", async () => {
    const claim = { issueDay: "2026-12-01", status: "pending", uid: "x" };
    await assertFails(
      setDoc(doc(adminDb(), `${RUN}/sends/2026-12-01_x2`), {
        ...claim,
        status: "sent",
        uid: "x2",
      }),
    );
    await assertFails(
      setDoc(doc(adminDb(), `${RUN}/sends/2026-12-02_x`), claim),
    );
    await assertFails(
      setDoc(doc(adminDb(), `${RUN}/sends/2026-12-01_x`), {
        ...claim,
        note: "extra",
      }),
    );
  });

  it("locks a send once it is recorded as sent", async () => {
    await assertFails(updateDoc(doc(adminDb(), SEND), { status: "failed" }));
    await assertFails(deleteDoc(doc(adminDb(), SEND)));
  });

  it("lets a failed send be retried, but not moved to someone else", async () => {
    const failed = `${RUN}/sends/2026-12-01_retry`;
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), failed), {
        issueDay: "2026-12-01",
        invoiceNumber: "DOK-202612-RETRY001",
        status: "failed",
        uid: "retry",
      });
    });
    await assertSucceeds(updateDoc(doc(adminDb(), failed), { status: "sent" }));

    const other = `${RUN}/sends/2026-12-01_moved`;
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), other), {
        issueDay: "2026-12-01",
        invoiceNumber: "DOK-202612-MOVED001",
        status: "failed",
        uid: "moved",
      });
    });
    await assertFails(
      updateDoc(doc(adminDb(), other), { uid: "someone-else" }),
    );
  });

  it("never rewrites what an invoice billed", async () => {
    const billed = `${RUN}/sends/2026-12-01_billed`;
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), billed), {
        amount: "$12.00",
        issueDay: "2026-12-01",
        plan: "silver",
        status: "failed",
        uid: "billed",
      });
    });
    await assertFails(updateDoc(doc(adminDb(), billed), { amount: "$0.00" }));
    await assertFails(updateDoc(doc(adminDb(), billed), { plan: "gold" }));
  });

  it("lets a superadmin mark a sent invoice paid as themself, and unpaid again", async () => {
    const paid = {
      paidAt: new Date(),
      paidBy: ADMIN,
      paymentNote: "MCB ref 4471",
    };
    await assertSucceeds(updateDoc(doc(adminDb(), SEND), paid));
    await assertSucceeds(
      updateDoc(doc(adminDb(), SEND), {
        paidAt: deleteField(),
        paidBy: deleteField(),
        paymentNote: deleteField(),
      }),
    );
  });

  it("refuses a payment by someone else, with a long note, or on top of other changes", async () => {
    const paidAt = new Date();
    await assertFails(
      updateDoc(doc(adminDb(), SEND), { paidAt, paidBy: "someone-else" }),
    );
    await assertFails(
      updateDoc(doc(adminDb(), SEND), {
        paidAt,
        paidBy: ADMIN,
        paymentNote: "x".repeat(201),
      }),
    );
    await assertFails(
      updateDoc(doc(adminDb(), SEND), {
        amount: "$0.00",
        paidAt,
        paidBy: ADMIN,
      }),
    );
    await assertFails(
      updateDoc(doc(aliceDb(), SEND), { paidAt, paidBy: ALICE }),
    );
  });

  it("refuses to mark an invoice paid before it went out", async () => {
    const failed = `${RUN}/sends/2026-12-01_unsent`;
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), failed), {
        issueDay: "2026-12-01",
        status: "failed",
        uid: "unsent",
      });
    });
    await assertFails(
      updateDoc(doc(adminDb(), failed), {
        paidAt: new Date(),
        paidBy: ADMIN,
      }),
    );
  });

  it("hides sends from the customer they bill", async () => {
    await assertFails(getDoc(doc(aliceDb(), SEND)));
  });
});
