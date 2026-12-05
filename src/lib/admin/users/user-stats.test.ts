import { describe, expect, it } from "vitest";

import type { AdminUserAccount } from "@/types/admin";

import { filterAccounts } from "./user-stats";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 10, 28);

const account = (overrides: Partial<AdminUserAccount> = {}): AdminUserAccount => ({
  createdAt: NOW - DAY,
  displayName: "Maya Laurent",
  email: "maya@laurent.test",
  provider: "password",
  role: "free",
  uid: "u_maya",
  updatedAt: null,
  ...overrides,
});

describe("filterAccounts", () => {
  const accounts = [
    account({ createdAt: NOW - 3 * DAY, displayName: "Zoe", email: "zoe@x.test", role: "gold", uid: "u_zoe" }),
    account({ createdAt: null, displayName: "Adam", email: "adam@x.test", uid: "u_adam" }),
    account({ companyName: "Northwind", createdAt: NOW - DAY, displayName: "Maya", uid: "u_maya" }),
  ];

  it("finds an account by company name", () => {
    expect(filterAccounts(accounts, { role: "all", search: "north", sort: "newest" }).map((a) => a.uid)).toEqual(["u_maya"]);
  });

  it("keeps only the chosen role", () => {
    expect(filterAccounts(accounts, { role: "gold", search: "", sort: "newest" }).map((a) => a.uid)).toEqual(["u_zoe"]);
  });

  it("sorts newest first with undated accounts last", () => {
    expect(filterAccounts(accounts, { role: "all", search: "", sort: "newest" }).map((a) => a.uid)).toEqual(["u_maya", "u_zoe", "u_adam"]);
  });

  it("keeps undated accounts last when sorting oldest first too", () => {
    expect(filterAccounts(accounts, { role: "all", search: "", sort: "oldest" }).map((a) => a.uid)).toEqual(["u_zoe", "u_maya", "u_adam"]);
  });

  it("does not reorder the array it was given", () => {
    const before = accounts.map((a) => a.uid);
    filterAccounts(accounts, { role: "all", search: "", sort: "name" });

    expect(accounts.map((a) => a.uid)).toEqual(before);
  });
});
