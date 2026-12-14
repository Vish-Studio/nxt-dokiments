import { describe, expect, it } from "vitest";

import { describeAdminRequest } from "@/lib/admin/audit/describe-request";

describe("describeAdminRequest", () => {
  it.each([
    ["GET", "/api/admin/users", "Users", "Viewed accounts", "All"],
    ["GET", "/api/admin/users/abc123", "Users", "Viewed account", "abc123"],
    [
      "GET",
      "/api/admin/account-counts",
      "Users",
      "Viewed account counts",
      "All",
    ],
    ["GET", "/api/admin/account-list", "Users", "Viewed account list", "All"],
    [
      "GET",
      "/api/admin/billing-accounts",
      "Users",
      "Viewed billing accounts",
      "All",
    ],
    ["GET", "/api/admin/feedback", "Feedback", "Viewed feedback", "All"],
    ["GET", "/api/admin/system", "System", "Viewed system status", "All"],
    ["GET", "/api/admin/plans", "Plans", "Viewed plan cards", "All"],
    ["PUT", "/api/admin/plans", "Plans", "Updated plan cards", "All"],
    ["POST", "/api/admin/invoices", "Invoices", "Created invoice runs", "All"],
    [
      "PUT",
      "/api/admin/invoices/run1",
      "Invoices",
      "Updated invoice run",
      "run1",
    ],
    [
      "POST",
      "/api/admin/invoices/run1/send",
      "Invoices",
      "Sent invoice run",
      "run1",
    ],
    [
      "GET",
      "/api/admin/invoices/history",
      "Invoices",
      "Viewed invoice history",
      "All",
    ],
    [
      "PUT",
      "/api/admin/invoices/run1/sends/2026-12-01_u1/payment",
      "Invoices",
      "Updated invoice payment",
      "run1/2026-12-01_u1",
    ],
  ])("describes %s %s", (method, path, area, action, target) => {
    expect(describeAdminRequest(method, path)).toMatchObject({
      action,
      area,
      target,
    });
  });

  it("marks a delete as destructive", () => {
    expect(
      describeAdminRequest("DELETE", "/api/admin/users/abc"),
    ).toMatchObject({
      action: "Deleted account",
      isDestructive: true,
    });
  });

  it("cleans and shortens a target taken from the URL", () => {
    const result = describeAdminRequest(
      "GET",
      `/api/admin/users/${"a".repeat(300)}%0A<script>`,
    );

    expect(result?.target).toBe("a".repeat(128));
    expect(
      describeAdminRequest("GET", "/api/admin/users/a%20b@x.com")?.target,
    ).toBe("a20bxcom");
  });

  it.each([
    "/api/admin/audit",
    "/api/admin/unknown",
    "/api/documents",
    "/admin/users",
  ])("does not record %s", (path) => {
    expect(describeAdminRequest("GET", path)).toBeNull();
  });
});
