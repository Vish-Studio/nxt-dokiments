import type { AdminAuditArea } from "@/types/admin";

/** What an admin request means in the audit log. */
export type AdminRequestDescription = {
  action: string;
  area: AdminAuditArea;
  isDestructive: boolean;
  target: string;
};

const areas: Record<
  string,
  { area: AdminAuditArea; plural: string; singular: string }
> = {
  "account-counts": {
    area: "Users",
    plural: "account counts",
    singular: "account counts",
  },
  "account-list": {
    area: "Users",
    plural: "account list",
    singular: "account list",
  },
  "billing-accounts": {
    area: "Users",
    plural: "billing accounts",
    singular: "billing accounts",
  },
  feedback: { area: "Feedback", plural: "feedback", singular: "feedback" },
  invoices: {
    area: "Invoices",
    plural: "invoice runs",
    singular: "invoice run",
  },
  newsletter: {
    area: "Newsletter",
    plural: "newsletter subscribers",
    singular: "newsletter subscriber",
  },
  plans: { area: "Plans", plural: "plan cards", singular: "plan card" },
  system: {
    area: "System",
    plural: "system status",
    singular: "system status",
  },
  users: { area: "Users", plural: "accounts", singular: "account" },
};

const verbs: Record<string, string> = {
  DELETE: "Deleted",
  GET: "Viewed",
  PATCH: "Updated",
  POST: "Created",
  PUT: "Updated",
};

/** Keeps the URL's IDs to the characters Firestore and Firebase use, and short. */
const cleanTarget = (value: string): string =>
  value.replace(/[^A-Za-z0-9_/-]/g, "").slice(0, 128);

/**
 * Turns an `/api/admin` request into the words the audit log shows.
 *
 * The audit log describes requests rather than relying on each route to
 * describe itself, so a new admin route is recorded the day it is added. It
 * reads only the method and the path, never a body, so nothing a customer
 * typed can end up in the log. Targets are IDs from the URL, cleaned to a
 * safe alphabet and length because the URL is untrusted.
 *
 * @param method - HTTP method of the request.
 * @param pathname - URL path, for example `/api/admin/users/abc123`.
 * @returns The area, action and target, or `null` for paths that are not
 *   recorded: anything outside `/api/admin`, an area this module does not know,
 *   and the audit log's own reads (paging it would otherwise fill it).
 *
 * @example
 * describeAdminRequest("GET", "/api/admin/users/abc123");
 * // { area: "Users", action: "Viewed account", target: "abc123", isDestructive: false }
 */
export const describeAdminRequest = (
  method: string,
  pathname: string,
): AdminRequestDescription | null => {
  const [prefix, scope, name, id, sub, subId, subAction] = pathname
    .split("/")
    .filter((segment, index) => index > 0 || segment !== "");
  const resource =
    prefix === "api" && scope === "admin" ? areas[name ?? ""] : undefined;

  if (!resource) return null;

  const verb = verbs[method.toUpperCase()] ?? "Requested";
  const isDestructive = method.toUpperCase() === "DELETE";

  if (name === "invoices" && id === "history") {
    return {
      action: "Viewed invoice history",
      area: resource.area,
      isDestructive: false,
      target: "All",
    };
  }

  if (name === "invoices" && sub === "sends" && subAction === "payment") {
    return {
      action: "Updated invoice payment",
      area: resource.area,
      isDestructive,
      target: cleanTarget(`${id}/${subId}`) || "All",
    };
  }

  if (name === "invoices" && sub === "send") {
    return {
      action: "Sent invoice run",
      area: resource.area,
      isDestructive: false,
      target: cleanTarget(id ?? "") || "All",
    };
  }

  return {
    action: `${verb} ${id ? resource.singular : resource.plural}`,
    area: resource.area,
    isDestructive,
    target: cleanTarget(id ?? "") || "All",
  };
};
