import { create } from "zustand";

/** One support lookup: which share, why, and when. */
export type ShareLookupRecord = {
  /** Epoch milliseconds the lookup was made. */
  at: number;
  /** The support request it answers, as the admin typed it. */
  reason: string;
  shareId: string;
};

type AdminShareLookupState = {
  /** Lookups made in this browser session, newest first. */
  lookups: ShareLookupRecord[];
  /** Records a lookup and returns it. */
  recordLookup: (shareId: string, reason: string) => ShareLookupRecord;
};

/**
 * Support lookups of single shares while the admin portal is open.
 *
 * The lookup page shows a share's status only after a reason is recorded here,
 * so nobody reaches a share by URL without saying why (purpose limitation,
 * DPA 2017 s.21(b)). Session-only stand-in: once the audit log exists,
 * `recordLookup` becomes a write to it from `/api/admin/sharing/{id}`, and the
 * server refuses a lookup without a reason.
 */
export const useAdminShareLookupStore = create<AdminShareLookupState>(
  (set) => ({
    lookups: [],
    recordLookup: (shareId, reason) => {
      const record = { at: Date.now(), reason, shareId };
      set((state) => ({ lookups: [record, ...state.lookups] }));
      return record;
    },
  }),
);
