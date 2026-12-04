import { create } from "zustand";

import { listSampleCampaigns } from "@/lib/admin/promotions/dummy-data";
import type { PromoCampaign } from "@/lib/admin/promotions/promo-campaign";

type AdminPromotionsState = {
  /** Every campaign, newest edits kept in place. */
  campaigns: PromoCampaign[];
  /** Adds a campaign, or replaces the one with the same ID, stamping `updatedAt`. */
  saveCampaign: (campaign: PromoCampaign) => void;
};

/**
 * Promo campaigns while the admin portal is open.
 *
 * A store because the Promotions list and the campaign editor
 * (`/admin/promotions/[id]`) share it. It starts from the registry plus sample
 * campaigns and lasts for the browser session only: sign-up keeps checking
 * codes against `promo-codes.ts` until campaigns are stored in Firestore, when
 * `saveCampaign` becomes an API write (and an audit-log entry).
 */
export const useAdminPromotionsStore = create<AdminPromotionsState>((set) => ({
  campaigns: listSampleCampaigns(),
  saveCampaign: (campaign) =>
    set((state) => {
      const saved = { ...campaign, updatedAt: Date.now() };
      const exists = state.campaigns.some((item) => item.id === campaign.id);

      return {
        campaigns: exists
          ? state.campaigns.map((item) =>
              item.id === campaign.id ? saved : item,
            )
          : [...state.campaigns, saved],
      };
    }),
}));
