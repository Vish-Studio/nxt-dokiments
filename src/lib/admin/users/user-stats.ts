import type { AdminUserAccount } from "@/types/admin";
import type { UserRole } from "@/types/auth";

/** How the Users list can be narrowed and ordered. */
export type AccountFilters = {
  /** A role to keep, or `"all"`. */
  role: UserRole | "all";
  /** Free text matched against name, email, company and UID, case-insensitively. */
  search: string;
  sort: AccountSort;
};

/**
 * Users list orderings.
 * - `name`: A to Z by display name.
 * - `newest`: most recently created first; accounts with no `createdAt` last.
 * - `oldest`: earliest created first; accounts with no `createdAt` last.
 */
export type AccountSort = "name" | "newest" | "oldest";

const compareCreatedAt = (
  a: Pick<AdminUserAccount, "createdAt">,
  b: Pick<AdminUserAccount, "createdAt">,
  direction: 1 | -1,
) => {
  // Profiles without a creation date are the oldest real accounts, but their age
  // is unknown, so they sink to the end in both directions instead of guessing.
  if (a.createdAt === null) return b.createdAt === null ? 0 : 1;
  if (b.createdAt === null) return -1;

  return (a.createdAt - b.createdAt) * direction;
};

/**
 * The Users list after search, role filter and sort.
 *
 * @param accounts - Every account, in any order. Not mutated.
 * @param filters - What the toolbar is set to.
 * @returns A new array.
 */
export const filterAccounts = (
  accounts: readonly AdminUserAccount[],
  { role, search, sort }: AccountFilters,
): AdminUserAccount[] => {
  const query = search.trim().toLowerCase();

  const matches = accounts.filter((account) => {
    if (role !== "all" && account.role !== role) return false;
    if (!query) return true;

    return [account.displayName, account.email, account.companyName ?? "", account.uid]
      .some((value) => value.toLowerCase().includes(query));
  });

  if (sort === "name") {
    return matches.sort((a, b) => a.displayName.localeCompare(b.displayName));
  }

  return matches.sort((a, b) => compareCreatedAt(a, b, sort === "newest" ? -1 : 1));
};
