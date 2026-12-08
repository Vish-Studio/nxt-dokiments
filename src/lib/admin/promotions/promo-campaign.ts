import {
  getScheduleStatus,
  type PublishState,
  type ScheduleStatus,
} from "@/lib/admin/schedule";
import { normalizePromoCode } from "@/lib/promo/promo-codes";

/**
 * Promo campaigns as data, so a superadmin can create and edit them.
 *
 * Today sign-up matches codes against the registry in
 * `src/lib/promo/promo-codes.ts`. This is the editable shape a campaign takes
 * once it moves to Firestore (`promoCampaigns/{id}`, read by the redeem route,
 * written by superadmins only): the registry's four fields plus the offer,
 * dates, a redemption cap and whether it is published. `id` stays the
 * redemption document ID, so it never changes after creation.
 */
export type PromoCampaign = {
  /** The code customers type, shown as written. Matching ignores case and spaces. */
  code: string;
  /** One line under the name on the sign-in and sign-up pages. */
  description: string;
  /** Last day it can be redeemed (`YYYY-MM-DD`), or `""` for no end. */
  endsOn: string;
  /** Stable slug and redemption document ID. Never changes once created. */
  id: string;
  /** Short name shown as the callout heading ("Launch Promo"). */
  label: string;
  /** How many accounts may redeem it, or `null` for no cap. */
  maxRedemptions: number | null;
  /** What the code gives, in a few words ("Gold free for 3 months"). Shown to admins. */
  offer: string;
  /** First day it can be redeemed (`YYYY-MM-DD`), or `""` for straight away. */
  startsOn: string;
  state: PublishState;
  /** Epoch milliseconds of the last save. */
  updatedAt: number;
};

/** Character and number ceilings for the campaign form. */
export const promoCampaignLimits = {
  codeMax: 24,
  codeMin: 4,
  description: 120,
  label: 40,
  maxRedemptions: 1_000_000,
  offer: 60,
} as const;

/** One problem with a campaign, keyed by the field it belongs to. */
export type PromoCampaignErrors = Partial<
  Record<
    "code" | "description" | "endsOn" | "label" | "maxRedemptions" | "offer",
    string
  >
>;

const CODE_PATTERN = /^[A-Za-z0-9!_-]+$/;

/**
 * Where a campaign stands on a given day (see {@link getScheduleStatus}).
 *
 * @param today - `YYYY-MM-DD`, from `toDayKey`.
 */
export const getCampaignStatus = (
  campaign: Pick<PromoCampaign, "endsOn" | "startsOn" | "state">,
  today: string,
): ScheduleStatus =>
  getScheduleStatus(
    { from: campaign.startsOn, state: campaign.state, until: campaign.endsOn },
    today,
  );

/**
 * Checks a campaign before it is published.
 *
 * The code must be unique once normalised the way sign-up compares codes
 * (`normalizePromoCode`), or one code would match two campaigns.
 *
 * @param campaign - The campaign being saved.
 * @param others - Every other campaign, to check the code against.
 * @returns An empty object when it can be published.
 */
export const validatePromoCampaign = (
  campaign: PromoCampaign,
  others: readonly PromoCampaign[],
): PromoCampaignErrors => {
  const errors: PromoCampaignErrors = {};
  const code = campaign.code.trim();
  const normalised = normalizePromoCode(code);

  if (!campaign.label.trim()) errors.label = "Add a name.";
  if (!campaign.description.trim())
    errors.description = "Say what the code unlocks.";
  if (!campaign.offer.trim()) errors.offer = "Describe the offer.";

  if (!code) {
    errors.code = "Add a code.";
  } else if (!CODE_PATTERN.test(code)) {
    errors.code = "Use letters, numbers, !, _ or - only.";
  } else if (
    code.length < promoCampaignLimits.codeMin ||
    code.length > promoCampaignLimits.codeMax
  ) {
    errors.code = `Use ${promoCampaignLimits.codeMin} to ${promoCampaignLimits.codeMax} characters.`;
  } else if (
    others.some(
      (other) =>
        other.id !== campaign.id &&
        normalizePromoCode(other.code) === normalised,
    )
  ) {
    errors.code = "This code is already in use.";
  }

  if (
    campaign.maxRedemptions !== null &&
    (!Number.isInteger(campaign.maxRedemptions) ||
      campaign.maxRedemptions < 1 ||
      campaign.maxRedemptions > promoCampaignLimits.maxRedemptions)
  ) {
    errors.maxRedemptions = "Use a whole number from 1, or leave it empty.";
  }

  if (
    campaign.startsOn &&
    campaign.endsOn &&
    campaign.endsOn < campaign.startsOn
  ) {
    errors.endsOn = "End on or after the start day.";
  }

  return errors;
};

/**
 * A blank draft campaign.
 *
 * @param id - Its permanent slug, made once by the caller.
 * @param now - Epoch milliseconds for `updatedAt`.
 */
export const createPromoCampaign = (
  id: string,
  now: number = Date.now(),
): PromoCampaign => ({
  code: "",
  description: "",
  endsOn: "",
  id,
  label: "",
  maxRedemptions: null,
  offer: "",
  startsOn: "",
  state: "draft",
  updatedAt: now,
});

/**
 * A campaign's permanent ID from its name: lower-case words joined by `-`, with
 * a short suffix so two campaigns with the same name never collide.
 *
 * @example
 * makeCampaignId("Year-end invoicing", "k3x9"); // "year-end-invoicing-k3x9"
 */
export const makeCampaignId = (label: string, suffix: string): string => {
  const slug = label
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

  return `${slug || "campaign"}-${suffix}`;
};
