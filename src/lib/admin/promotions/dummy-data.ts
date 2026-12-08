import type { PromoCampaign } from "@/lib/admin/promotions/promo-campaign";
import { daysAgo } from "@/lib/admin/sample-data";
import { promoCodes } from "@/lib/promo/promo-codes";

/**
 * Starting campaigns for the Promotions admin: every campaign in the real
 * registry (`promo-codes.ts`, published with no dates), plus a scheduled
 * campaign and a draft, as data.
 *
 * Sign-up does not read this yet. To make it real, store campaigns in
 * `promoCampaigns/{id}` (read: the redeem route; write: superadmins), have
 * `findPromoCode` look there with the registry as fallback and check the
 * dates, state and cap, then replace `listSampleCampaigns` with that read and
 * the store's actions with writes to `/api/admin/promotions`.
 */
const extraCampaigns: PromoCampaign[] = [
  {
    code: "YEAREND26",
    description: "Invoice templates free until the new year.",
    endsOn: "2099-12-31",
    id: "year-end-2026",
    label: "Year-end invoicing",
    maxRedemptions: 500,
    offer: "Silver free for 1 month",
    startsOn: "2099-12-15",
    state: "published",
    updatedAt: daysAgo(1),
  },
  {
    code: "COWORK",
    description: "For members of our co-working partners.",
    endsOn: "",
    id: "partner-cowork",
    label: "Partner: co-working",
    maxRedemptions: null,
    offer: "Gold 30% off for 6 months",
    startsOn: "",
    state: "draft",
    updatedAt: daysAgo(0, 3),
  },
];

/** Sample campaigns, registry first. Swap for a Firestore read when campaigns are stored. */
export const listSampleCampaigns = (): PromoCampaign[] => [
  ...promoCodes.map((promo) => ({
    ...promo,
    endsOn: "",
    maxRedemptions: null,
    offer: "Every template free during launch",
    startsOn: "",
    state: "published" as const,
    updatedAt: daysAgo(30),
  })),
  ...extraCampaigns.map((campaign) => ({ ...campaign })),
];

/**
 * Sample usage for the promo codes in `src/lib/promo/promo-codes.ts`.
 *
 * The campaigns themselves are real (that registry); how often each was used
 * is not, because redemptions live under `users/{uid}/promoRedemptions` and
 * cannot be counted across accounts. A counter document per campaign, bumped by
 * `POST /api/promo-redemptions`, would make this real: replace
 * `getSamplePromoUsage` then.
 */

/** How one campaign has been used. */
export type PromoUsage = {
  /** Redemptions so far. */
  redeemed: number;
  recent: PromoRedemption[];
};

/** One recent redemption. */
export type PromoRedemption = {
  /** Epoch milliseconds. */
  at: number;
  email: string;
  name: string;
};

const usage: Record<string, PromoUsage> = {
  "launch-2026": {
    recent: [
      { at: daysAgo(0, 0.8), email: "jonas@weber.test", name: "Jonas Weber" },
      { at: daysAgo(0, 1.5), email: "elif@demir.test", name: "Elif Demir" },
      { at: daysAgo(0, 11), email: "sam@patel.test", name: "Sam Patel" },
      { at: daysAgo(8), email: "ana@costa.test", name: "Ana Costa" },
    ],
    redeemed: 318,
  },
};

/**
 * Sample usage for one campaign.
 *
 * @param campaignId - The campaign's stable `id` from the promo registry.
 * @returns Its usage, or zero redemptions when the sample has none.
 */
export const getSamplePromoUsage = (campaignId: string): PromoUsage =>
  usage[campaignId] ?? { recent: [], redeemed: 0 };
