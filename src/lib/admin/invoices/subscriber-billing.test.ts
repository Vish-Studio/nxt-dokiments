import { describe, expect, it } from "vitest";

import {
  accountInvoices,
  formatPlanPrice,
  invoiceRecordPill,
  type InvoiceRecord,
  subscriberMonthStatus,
  sumInvoiceAmounts,
  unpaidInvoices,
} from "@/lib/admin/invoices/subscriber-billing";
import {
  createInvoiceRun,
  type InvoiceRun,
} from "@/lib/admin/invoices/subscriber-invoice";
import type { AdminUserAccount } from "@/types/admin";

const account = (
  role: AdminUserAccount["role"] = "silver",
): AdminUserAccount => ({
  createdAt: 0,
  displayName: "Asha",
  email: "asha@x.test",
  provider: "password",
  role,
  uid: "u_1",
  updatedAt: 0,
});

const monthly: InvoiceRun = {
  ...createInvoiceRun(0),
  dayOfMonth: 15,
  id: "run_m",
  name: "Monthly billing",
  startsOn: "2026-09-15",
  state: "published",
};

const record = (overrides: Partial<InvoiceRecord>): InvoiceRecord => ({
  amount: "$12.00",
  invoiceNumber: "DOK-202612-AAAA0001",
  issueDay: "2026-12-15",
  paidAt: null,
  paidBy: "",
  paymentNote: "",
  plan: "silver",
  runId: "run_m",
  settledAt: 1,
  status: "sent",
  uid: "u_1",
  ...overrides,
});

const status = (input: {
  records?: InvoiceRecord[];
  role?: AdminUserAccount["role"];
  runs?: InvoiceRun[];
  today?: string;
}) =>
  subscriberMonthStatus({
    account: account(input.role),
    records: input.records ?? [],
    runs: input.runs ?? [monthly],
    today: input.today ?? "2026-12-05",
  });

describe("subscriberMonthStatus", () => {
  it("skips plans that are not billed monthly", () => {
    expect(status({ role: "free" })).toBeNull();
    expect(status({ role: "superadmin" })).toBeNull();
  });

  it("is sent once this month's invoice went out, whatever else failed", () => {
    expect(
      status({
        records: [
          record({ status: "failed" }),
          record({ runId: "run_x", status: "sent" }),
        ],
      }),
    ).toMatchObject({
      invoiceNumber: "DOK-202612-AAAA0001",
      runId: "run_x",
      state: "sent",
    });
  });

  it("is unpaid until a superadmin marks this month's invoice paid", () => {
    expect(status({ records: [record({})] })).toMatchObject({
      note: expect.stringContaining("Awaiting payment"),
      state: "sent",
    });
    expect(
      status({ records: [record({ paidAt: Date.parse("2026-12-18") })] }),
    ).toMatchObject({ note: expect.stringContaining("paid"), state: "paid" });
  });

  it("ignores other months and other accounts", () => {
    expect(
      status({
        records: [record({ issueDay: "2026-11-15" }), record({ uid: "u_2" })],
      }),
    ).toMatchObject({ state: "scheduled" });
  });

  it("is scheduled before the run's day and due on or after it", () => {
    expect(status({ today: "2026-12-05" })).toMatchObject({
      note: expect.stringContaining("Monthly billing"),
      state: "scheduled",
    });
    expect(status({ today: "2026-12-20" })).toMatchObject({ state: "due" });
  });

  it("is not invoiced when no published run covers the plan", () => {
    expect(status({ runs: [{ ...monthly, state: "draft" }] })).toMatchObject({
      runId: null,
      state: "not-covered",
    });
    expect(status({ runs: [{ ...monthly, audience: "gold" }] })).toMatchObject({
      state: "not-covered",
    });
  });

  it("is not invoiced when this month's run already went out without them", () => {
    expect(
      status({
        runs: [{ ...monthly, lastIssueDay: "2026-12-15" }],
        today: "2026-12-20",
      }),
    ).toMatchObject({
      note: expect.stringContaining("before this account joined"),
      runId: "run_m",
      state: "not-covered",
    });
  });

  it("counts an unsent Send now run and a one-off this month", () => {
    expect(
      status({ runs: [{ ...monthly, lastSentAt: null, schedule: "now" }] }),
    ).toMatchObject({ state: "due" });
    expect(
      status({
        runs: [{ ...monthly, schedule: "once", startsOn: "2026-12-28" }],
      }),
    ).toMatchObject({ state: "scheduled" });
    expect(
      status({
        runs: [{ ...monthly, schedule: "once", startsOn: "2027-01-02" }],
      }),
    ).toMatchObject({ state: "not-covered" });
  });
});

describe("accountInvoices", () => {
  it("lists one account's invoices, newest first", () => {
    const list = accountInvoices(
      [
        record({ issueDay: "2026-10-15" }),
        record({ issueDay: "2026-12-15" }),
        record({ issueDay: "2026-11-15", uid: "u_2" }),
      ],
      "u_1",
    );

    expect(list.map((item) => item.issueDay)).toEqual([
      "2026-12-15",
      "2026-10-15",
    ]);
  });
});

describe("formatPlanPrice", () => {
  it("prices monthly plans only", () => {
    expect(formatPlanPrice("silver")).toBe("$12 a month");
    expect(formatPlanPrice("gold")).toBe("$29 a month");
    expect(formatPlanPrice("free")).toBeNull();
  });
});

describe("payments", () => {
  it("labels sent invoices paid or unpaid, and others by their send status", () => {
    expect(invoiceRecordPill(record({}))).toEqual({
      label: "Unpaid",
      tone: "warning",
    });
    expect(invoiceRecordPill(record({ paidAt: 1 }))).toEqual({
      label: "Paid",
      tone: "success",
    });
    expect(invoiceRecordPill(record({ status: "failed" }))).toEqual({
      label: "Failed",
      tone: "error",
    });
  });

  it("lists only sent, unmarked invoices as unpaid, newest first", () => {
    const list = unpaidInvoices([
      record({ issueDay: "2026-10-15" }),
      record({ issueDay: "2026-11-15", paidAt: 1 }),
      record({ issueDay: "2026-12-15" }),
      record({ issueDay: "2026-12-16", status: "undeliverable" }),
    ]);

    expect(list.map((item) => item.issueDay)).toEqual([
      "2026-12-15",
      "2026-10-15",
    ]);
  });

  it("sums amounts, but never shows a partial total", () => {
    expect(
      sumInvoiceAmounts([
        record({ amount: "$19.55" }),
        record({ amount: "$39.10" }),
      ]),
    ).toBe("$58.65");
    expect(sumInvoiceAmounts([])).toBe("$0.00");
    expect(
      sumInvoiceAmounts([record({ amount: "$19.55" }), record({ amount: "" })]),
    ).toBeNull();
  });
});
