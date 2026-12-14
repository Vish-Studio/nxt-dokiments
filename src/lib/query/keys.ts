/**
 * Central registry of TanStack Query cache keys.
 *
 * No hook or component should hand-write a key array — importing from here
 * guarantees every consumer of the same resource shares one cache entry, and
 * keeps key hierarchies (e.g. `templates.all()` vs `templates.list(filters)`)
 * consistent for partial invalidation (`invalidateQueries` matches by prefix).
 */
export const queryKeys = {
  /** The admin portal's reads (`/api/admin/*`). Superadmin only. */
  admin: {
    /** Prefix covering every admin query. */
    all: () => ["admin"] as const,
    /** The Users list, every page. */
    accountList: () => ["admin", "account-list"] as const,
    /** Account totals for Overview and Plans. */
    accountCounts: () => ["admin", "account-counts"] as const,
    /** Silver and Gold accounts, with or without the accounts that were invoiced. */
    billingAccounts: (invoiced: boolean) =>
      ["admin", "billing-accounts", invoiced] as const,
    /** The audit log, every page. */
    audit: () => ["admin", "audit"] as const,
    /** Every feedback submission. */
    feedback: () => ["admin", "feedback"] as const,
    /**
     * Invoices emailed, every account or one. Under `invoiceRuns()`, so a
     * send that refreshes the runs refreshes the history too.
     */
    invoiceHistory: (uid?: string) =>
      ["admin", "invoices", "history", uid ?? "all"] as const,
    /** One invoice run, for its editor. */
    invoiceRun: (id: string) => ["admin", "invoices", id] as const,
    /** Every invoice run. */
    invoiceRuns: () => ["admin", "invoices"] as const,
    /** Every newsletter subscriber. */
    newsletter: () => ["admin", "newsletter"] as const,
    /** Every plan card, hidden ones included. */
    plans: () => ["admin", "plans"] as const,
    /** Flags, configuration checks, version and administrators. */
    system: () => ["admin", "system"] as const,
    /** One account's detail page. */
    user: (uid: string) => ["admin", "users", uid] as const,
  },

  /** The current signed-in user's session (`GET /api/auth/me`). */
  session: () => ["session"] as const,

  templates: {
    /** Prefix covering every templates query, list or detail — invalidate this to refetch all of them. */
    all: () => ["templates"] as const,
    /** The active catalog, optionally filtered by style and/or tier. */
    list: (filters?: { styleId?: string; tier?: string }) =>
      ["templates", "list", filters ?? {}] as const,
    /** A single template by ID. */
    detail: (id: string) => ["templates", "detail", id] as const,
  },

  savedTemplates: {
    /** The signed-in user's saved-template library. There is only ever one list — no per-user filters. */
    all: () => ["saved-templates"] as const,
  },

  branding: {
    /** The signed-in user's logo settings. There is only ever one. */
    all: () => ["branding"] as const,
  },

  clients: {
    /** The signed-in user's client book. There is only ever one list — no filters. */
    all: () => ["clients"] as const,
  },

  documents: {
    /** Prefix covering every documents query, list or detail. */
    all: () => ["documents"] as const,
    /** The signed-in user's documents, optionally filtered to one template. */
    list: (templateId?: string) =>
      ["documents", "list", templateId ?? null] as const,
    /** A single document by ID. */
    detail: (id: string) => ["documents", "detail", id] as const,
  },

  sharedDocuments: {
    /** Documents shared with the signed-in user. There is only ever one list — no filters. */
    all: () => ["shared-documents"] as const,
    /** Documents the signed-in user has shared with others. */
    byMe: () => ["shared-documents", "by-me"] as const,
    /** One shared document by ID. */
    detail: (id: string) => ["shared-documents", "detail", id] as const,
  },

  sharedInvites: {
    /** The public preview behind one invite link. */
    detail: (token: string) => ["shared-invites", token] as const,
  },

  shareRecipients: {
    /** People the signed-in user has shared documents with. There is only ever one list — no filters. */
    all: () => ["share-recipients"] as const,
  },

  promoRedemptions: {
    /** The promo codes the signed-in user has redeemed. There is only ever one list — no filters. */
    all: () => ["promo-redemptions"] as const,
  },

  notifications: {
    /** Server-produced notifications for the signed-in user. */
    all: () => ["notifications"] as const,
  },
};
