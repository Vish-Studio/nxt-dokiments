import "server-only";

import { sendNotification } from "web-push";

import {
  getAdminAccessToken,
  hasAdminConfig,
} from "@/lib/firebase/server-admin";
import {
  deletePushSubscriptionFor,
  listPushSubscriptionsFor,
} from "@/lib/firebase/server-push-subscriptions";
import { getPushConfig, hasPushConfig } from "@/lib/push/config";
import { pushNotificationsEnabled } from "@/lib/push/feature-flag";
import type { AuthSession } from "@/types/auth";
import type { PushPayload } from "@/types/push";

/**
 * How a {@link sendPushToUser} call went.
 *
 * - `ok: true`: `sent` devices accepted the push (it can be `0` when the user
 *   has no devices subscribed, which is not a failure) and `removed` expired
 *   subscriptions were cleaned up.
 * - `ok: false`: nothing was attempted (`reason: "disabled"`, the flag is off,
 *   the VAPID keys are missing, or for {@link sendPushToUid} no admin access) or the device list could not be read
 *   (`reason: "error"`).
 */
export type SendPushResult =
  | { ok: true; sent: number; removed: number }
  | { ok: false; reason: "disabled" | "error" };

/** The push service says this subscription is gone for good (unsubscribed or expired). */
const isGone = (error: unknown): boolean => {
  const status = (error as { statusCode?: number } | null)?.statusCode;
  return status === 404 || status === 410;
};

/**
 * Delivers `payload` to every device of `uid`, reading and cleaning up their
 * subscriptions with `token`. The shared core of both public senders.
 */
const deliver = async (
  uid: string,
  token: string,
  payload: PushPayload,
): Promise<SendPushResult> => {
  const { privateKey, publicKey, subject } = getPushConfig();

  try {
    const subscriptions = await listPushSubscriptionsFor(uid, token);
    const body = JSON.stringify(payload);
    let sent = 0;
    let removed = 0;

    await Promise.all(
      subscriptions.map(async (subscription) => {
        try {
          await sendNotification(
            { endpoint: subscription.endpoint, keys: subscription.keys },
            body,
            {
              TTL: 60 * 60 * 24,
              vapidDetails: { privateKey, publicKey, subject },
            },
          );
          sent += 1;
        } catch (error) {
          if (isGone(error)) {
            await deletePushSubscriptionFor(
              uid,
              token,
              subscription.endpoint,
            ).catch(() => undefined);
            removed += 1;
            return;
          }

          const status = (error as { statusCode?: number } | null)?.statusCode;
          console.error(
            `[push] send failed${status ? ` (status ${status})` : ""}`,
          );
        }
      }),
    );

    return { ok: true, removed, sent };
  } catch (error) {
    console.error(
      `[push] could not load subscriptions: ${error instanceof Error ? error.message : "unknown error"}`,
    );
    return { ok: false, reason: "error" };
  }
};

const pushAvailable = () => pushNotificationsEnabled && hasPushConfig();

/**
 * Sends one push to every device the signed-in user has subscribed.
 *
 * This and {@link sendPushToUid} are the only functions that talk to the push
 * services, so features never import `web-push` directly. It never throws: a
 * failed push must not fail the request that triggered it. Subscriptions the
 * push service reports as gone (`404`/`410`) are deleted so they are not retried
 * forever; any other per-device failure is logged without the endpoint, which is
 * a bearer secret for that device.
 *
 * It acts as the **session's own** user, so it can only reach their own devices.
 * To notify someone else, use {@link sendPushToUid}.
 *
 * @example
 * after(async () => {
 *   const result = await sendPushToUser(session, {
 *     body: "Invoice 12 was signed",
 *     title: "Document signed",
 *     url: "/my-documents",
 *   });
 *   if (!result.ok) console.error("[push] not sent", result.reason);
 * });
 */
export const sendPushToUser = async (
  session: AuthSession,
  payload: PushPayload,
): Promise<SendPushResult> => {
  if (!pushAvailable()) return { ok: false, reason: "disabled" };

  return deliver(session.user.uid, session.idToken, payload);
};

/**
 * Whether {@link sendPushToUid} can do anything: the feature is on and both the
 * VAPID keys and admin access are configured. Lets a caller skip lookups it would
 * otherwise do for nothing.
 */
export const canSendPushToUid = (): boolean =>
  pushAvailable() && hasAdminConfig();

/**
 * Sends one push to every device of **another** user, identified by uid.
 *
 * Needed when the person who triggered the event is not the person to notify: a
 * recipient signs and the owner is told. Subscriptions are readable only by their
 * owner under `firestore.rules`, so this reads them with admin access (see
 * `server-admin.ts`), which bypasses those rules. Callers must therefore decide
 * *whether* a user should be notified before calling, for example that the event
 * really concerns them. Same never-throws contract as {@link sendPushToUser}.
 *
 * @param uid - The user to notify.
 * @returns `ok: false` with `reason: "disabled"` when push is off, the VAPID keys
 *   or admin access are missing, so a half-configured environment is a no-op.
 *
 * @example
 * after(() => sendPushToUid(document.ownerId, { body, title, url, tag }));
 */
export const sendPushToUid = async (
  uid: string,
  payload: PushPayload,
): Promise<SendPushResult> => {
  if (!canSendPushToUid()) return { ok: false, reason: "disabled" };

  try {
    return await deliver(uid, await getAdminAccessToken(), payload);
  } catch (error) {
    console.error(
      `[push] admin access failed: ${error instanceof Error ? error.message : "unknown error"}`,
    );
    return { ok: false, reason: "error" };
  }
};
