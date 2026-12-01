import { describe, expect, it } from "vitest";

import {
  createInvoiceRun,
  dueIssueDay,
  getInvoiceRunStatus,
  type InvoiceRun,
  invoiceNumber,
  invoiceTemplates,
  listInvoiceRecipients,
  nextSendDays,
  subscriberInvoiceValues,
  validateInvoiceRun,
} from "@/lib/admin/invoices/subscriber-invoice";
import { readLineItems, writeLineItems } from "@/lib/market-place/line-items";
import type { AdminUserAccount } from "@/types/admin";

const account = (changes: Partial<AdminUserAccount>): AdminUserAccount => ({
  companyName: "Laurent Studio",
  createdAt: 0,
  displayName: "Maya Laurent",
  email: "maya@laurent.test",
  provider: "password",
  role: "silver",
  uid: "u_1",
  updatedAt: 0,
  ...changes,
});

const accounts = [
  account({ displayName: "Zoe Gold", role: "gold", uid: "g" }),
  account({ displayName: "Maya Laurent", uid: "s" }),
  account({ displayName: "Free Person", role: "free", uid: "f" }),
  account({ displayName: "Admin", role: "superadmin", uid: "a" }),
];

const run = (changes: Partial<InvoiceRun> = {}): InvoiceRun => ({
  ...createInvoiceRun(0),
  id: "run",
  name: "Monthly subscriptions",
  startsOn: "2026-12-01",
  ...changes,
});

describe("invoiceTemplates", () => {
  it("lists one invoice template per style", () => {
    expect(invoiceTemplates.length).toBeGreaterThan(0);
    expect(
      invoiceTemplates.every((template) => template.documentType === "invoice"),
    ).toBe(true);
  });
});

describe("listInvoiceRecipients", () => {
  it("keeps monthly plans only, by name", () => {
    expect(listInvoiceRecipients(accounts, "all").map((a) => a.uid)).toEqual([
      "s",
      "g",
    ]);
    expect(listInvoiceRecipients(accounts, "gold").map((a) => a.uid)).toEqual([
      "g",
    ]);
  });
});

describe("subscriberInvoiceValues", () => {
  const values = subscriberInvoiceValues({
    account: account({}),
    issueDay: "2026-12-01",
    run: run({
      dueInDays: 14,
      values: {
        ...createInvoiceRun(0).values,
        invoiceNumber: "typed by mistake",
        items: writeLineItems([
          { description: "Extra seat", price: "5", quantity: "2" },
          { description: "", price: "", quantity: "1" },
        ]),
        tax: "15%",
        toName: "typed by mistake",
      },
    }),
    template: invoiceTemplates[0],
  });

  it("fills the recipient the way the editor fills a client", () => {
    expect(values.toName).toBe("Laurent Studio");
    expect(values.toEmail).toBe("maya@laurent.test");
  });

  it("keeps what the superadmin filled in", () => {
    expect(values.fromName).toBe("Dokiments");
    expect(values.paymentInstructions).toMatch(/card on your account/);
  });

  it("puts the plan line first, drops blank rows and totals everything", () => {
    expect(values.invoiceNumber).toMatch(/^DOK-202612-[0-9A-F]{8}$/);
    expect(values.date).toBe("2026-12-01");
    expect(values.dueDate).toBe("2026-12-15");
    expect(readLineItems(values.items)).toEqual([
      {
        description: "Dokiments Silver plan, December 2026",
        price: "12.00",
        quantity: "1",
      },
      { description: "Extra seat", price: "5", quantity: "2" },
    ]);
    expect(values.subtotal).toBe("$22.00");
    expect(values.total).toBe("$25.30");
  });

  it("returns nothing for an account not on a monthly plan", () => {
    expect(
      subscriberInvoiceValues({
        account: account({ role: "free" }),
        issueDay: "2026-12-01",
        run: run(),
        template: invoiceTemplates[0],
      }),
    ).toEqual({});
  });
});

describe("invoiceNumber", () => {
  it("is prefix, month and an eight-character reference", () => {
    expect(invoiceNumber("GLD-", "2027-01-01", "run_a", "u_1")).toMatch(
      /^GLD-202701-[0-9A-F]{8}$/,
    );
  });

  it("is stable for a run and account, whatever else changes", () => {
    expect(invoiceNumber("DOK-", "2026-12-01", "run_a", "u_1")).toBe(
      invoiceNumber("DOK-", "2026-12-20", "run_a", "u_1"),
    );
  });

  it("differs between runs and between accounts", () => {
    const numbers = new Set([
      invoiceNumber("DOK-", "2026-12-01", "run_a", "u_1"),
      invoiceNumber("DOK-", "2026-12-01", "run_b", "u_1"),
      invoiceNumber("DOK-", "2026-12-01", "run_a", "u_2"),
    ]);
    expect(numbers.size).toBe(3);
  });
});

describe("nextSendDays", () => {
  it("lists the coming monthly days from today", () => {
    expect(
      nextSendDays(
        run({ dayOfMonth: 1, schedule: "monthly" }),
        "2026-12-05",
        2,
      ),
    ).toEqual(["2027-01-01", "2027-02-01"]);
  });

  it("gives a one-off its day until it has been sent", () => {
    expect(
      nextSendDays(
        run({ schedule: "once", startsOn: "2026-12-20" }),
        "2026-12-05",
      ),
    ).toEqual(["2026-12-20"]);
    expect(
      nextSendDays(run({ lastSentAt: 1, schedule: "once" }), "2026-12-05"),
    ).toEqual([]);
  });
});

describe("dueIssueDay", () => {
  const monthly = run({
    dayOfMonth: 1,
    schedule: "monthly",
    startsOn: "2026-09-01",
    state: "published",
  });

  it("is due on the day, and catches up later in the month", () => {
    expect(
      dueIssueDay({ ...monthly, lastIssueDay: "2026-11-01" }, "2026-12-01"),
    ).toBe("2026-12-01");
    expect(
      dueIssueDay({ ...monthly, lastIssueDay: "2026-11-01" }, "2026-12-09"),
    ).toBe("2026-12-01");
  });

  it("is not due again once that month is sent", () => {
    expect(
      dueIssueDay({ ...monthly, lastIssueDay: "2026-12-01" }, "2026-12-09"),
    ).toBeNull();
  });

  it("uses last month's day before this month's arrives", () => {
    expect(
      dueIssueDay(
        { ...monthly, dayOfMonth: 15, lastIssueDay: "2026-10-15" },
        "2026-12-03",
      ),
    ).toBe("2026-11-15");
  });

  it("does not bill a month twice when the day of the month moves", () => {
    // Sent on the 1st, then moved to the 15th: December is already billed.
    expect(
      dueIssueDay(
        { ...monthly, dayOfMonth: 15, lastIssueDay: "2026-12-01" },
        "2026-12-15",
      ),
    ).toBeNull();
    expect(
      dueIssueDay(
        { ...monthly, dayOfMonth: 15, lastIssueDay: "2026-12-01" },
        "2027-01-15",
      ),
    ).toBe("2027-01-15");
  });

  it("waits for the start day", () => {
    expect(
      dueIssueDay({ ...monthly, startsOn: "2027-01-01" }, "2026-12-09"),
    ).toBeNull();
  });

  it("sends a one-off once, on or after its day", () => {
    const once = run({
      schedule: "once",
      startsOn: "2026-12-05",
      state: "published",
    });
    expect(dueIssueDay(once, "2026-12-04")).toBeNull();
    expect(dueIssueDay(once, "2026-12-06")).toBe("2026-12-05");
    expect(
      dueIssueDay({ ...once, lastIssueDay: "2026-12-05" }, "2026-12-06"),
    ).toBeNull();
  });

  it("never schedules drafts or send-now runs", () => {
    expect(
      dueIssueDay({ ...monthly, state: "draft" }, "2026-12-01"),
    ).toBeNull();
    expect(
      dueIssueDay({ ...monthly, schedule: "now" }, "2026-12-01"),
    ).toBeNull();
  });
});

describe("getInvoiceRunStatus", () => {
  it("follows state, schedule and sends", () => {
    expect(getInvoiceRunStatus(run(), "2026-12-05")).toBe("draft");
    expect(
      getInvoiceRunStatus(
        run({ schedule: "monthly", state: "published" }),
        "2026-12-05",
      ),
    ).toBe("live");
    expect(
      getInvoiceRunStatus(
        run({ schedule: "once", startsOn: "2026-12-20", state: "published" }),
        "2026-12-05",
      ),
    ).toBe("scheduled");
    expect(
      getInvoiceRunStatus(
        run({ lastSentAt: 1, schedule: "now", state: "published" }),
        "2026-12-05",
      ),
    ).toBe("ended");
  });
});

describe("validateInvoiceRun", () => {
  it("accepts a complete run", () => {
    expect(validateInvoiceRun(run(), 3)).toEqual({});
  });

  it("flags missing fields and an empty audience", () => {
    const errors = validateInvoiceRun(
      run({ dayOfMonth: 31, name: " ", startsOn: "", values: {} }),
      0,
    );
    expect(Object.keys(errors).sort()).toEqual([
      "dayOfMonth",
      "fromName",
      "name",
      "recipients",
      "startsOn",
    ]);
  });
});
