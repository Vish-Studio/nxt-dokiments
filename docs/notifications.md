# Notification center

The bell in the dashboard header (`NotificationBell`) renders one merged list of
`AppNotification`s (`src/types/notification.ts`). It does not know where an item
comes from, so new kinds plug in without touching the UI.

## The panel

`NotificationBell` opens an anchored popover on desktop and a bottom sheet on
phones (titled with the bell icon). Both hold the same panel:

- **Header:** "Notifications", a golden "N new" count, and "Mark all as read"
  (disabled when nothing is unread). On phones the sheet's own title replaces the
  heading.
- **List:** split by `groupNotifications` into **New** (unread) and **Earlier**
  (read), each with its count; an empty section is not shown. Each
  `NotificationListItem` has a tinted icon tile (purple template, blue shared,
  green signed, golden update), the title with an unread dot (also announced as
  "(unread)"), a two-line body, the age (`dd mmm yyyy` on hover) and one action
  button. A persistent notification's action is golden.
- **States:** a skeleton while the first fetch is in flight, and "You're all
  caught up" with what will show up here when there is nothing.
- Using an action link or button closes the panel, so it never lingers over the
  next page. "Mark all as read" also closes it.

## Existing sources

| Kind | Where it runs | Read state |
| --- | --- | --- |
| `template` | Server (`serverNotificationSources`) — derived from `templates/{id}.createdAt` | `users/{uid}/notificationMeta/state.lastSeenAt`, set by "Mark all as read" |
| `document-shared` | Server (`serverNotificationSources`) — derived from the recipient's `sharedDocuments` query (`sharedDocumentNotifications`); only while document sharing is enabled | Same `lastSeenAt` as `template` |
| `document-signed` | Server (`serverNotificationSources`) — derived from the owner's `sharedDocuments` query (`signedDocumentNotifications`); only while document sharing is enabled | Same `lastSeenAt` as `template` |
| `app-update` | Client (`useAppUpdateNotifications`) — fed by `useAppUpdate` through `app-update-store` | Persistent: shown until the update is applied |

A `document-shared` notification is stamped with the recipient's `invitedAt`, which
a re-share keeps, so refreshing a share does not notify again. Revoked shares are
skipped. It links to `/my-documents?tab=shared`, which opens the **Shared with me**
tab. They also arrive as a push notification where enabled (see
[push-notifications.md](push-notifications.md)); otherwise they appear on the next
poll or window focus.

A `document-signed` notification goes to the **owner** when a recipient signs. It
is stamped with the signature's `signedAt` (one per signature, never repeated),
reads "<signer email> signed a document", and links to the shared copy at
`/my-documents/shared/<id>`. Recipients never receive it. The owner is also sent
an email and, where enabled, a push notification.

Templates added within 10 minutes of each other are announced as one notification.
Items older than 14 days drop off. **A template only notifies if it has a
`createdAt` timestamp** — `npm run seed:templates` sets it for new templates only
and never rewrites it on a re-seed. Any future admin write path must do the same.

To add `createdAt` to templates that predate this, run
`npm run backfill:template-created-at` (same env as `seed:templates`). It only
fills templates missing the field and defaults to 30 days ago, so the existing
catalog is *not* announced as new. To trigger notifications on purpose (e.g. to
test the bell), run it for specific templates:
`BACKFILL_TEMPLATE_IDS=modern-invoice,classic-nda BACKFILL_CREATED_AT=now npm run backfill:template-created-at`.
It skips templates that already have a `createdAt`; add `BACKFILL_FORCE=1` (only
allowed together with `BACKFILL_TEMPLATE_IDS`) to overwrite one when re-testing.

## Endpoints

- `GET /api/notifications` → `{ notifications: AppNotification[] }`, newest first,
  aggregated from every server source. A failing source is skipped.
- `POST /api/notifications/read` → `{ lastSeenAt }`. Marks everything up to now read.

The client polls every 60 seconds and on window focus.

## Adding a new kind

**Server-derived** (needs per-user or database data):
1. Add a `ServerNotificationSource` to `serverNotificationSources` in
   `src/lib/notifications/server-sources.ts`. Return items with a unique
   `id` (`"<kind>:<key>"`) and `createdAt`; `read` is decided by the route.
2. Optionally give the `kind` an icon in `kindIcons` (`notification-list-item.tsx`) and a colour in `accents` (`src/lib/notifications/notification-display.ts`). An unknown kind gets a generic icon on a neutral tile.

**Client-only** (browser state, like app updates):
1. Write a hook returning `AppNotification[]` (see `use-app-update-notifications.ts`).
   Use `action.onClick` for in-page actions and `persistent: true` for conditions
   that should stay until they clear.
2. Call it in `useNotifications` (`src/hooks/notifications/use-notifications.ts`)
   and add it to the merged list.

If a future kind needs per-user stored records (e.g. billing events), write them
under `users/{uid}/…` and expose them through a new server source; the API and UI
stay the same. Deploy `firestore.rules` after pulling this change
(`firebase deploy --only firestore:rules`).
