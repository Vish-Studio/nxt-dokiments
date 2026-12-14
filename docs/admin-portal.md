# Admin portal

A superadmin's view of the product and its accounts, at `/admin`. Built to the
approved design canvas ("Dokiments Admin Portal") with the app's own shell and
components.

## Access

- **Feature flag.** The whole portal is off unless
  `NEXT_PUBLIC_ADMIN_PORTAL_ENABLED` is exactly `"true"`
  (`adminPortalEnabled`, `src/lib/admin/feature-flag.ts`). While off, even a
  superadmin sees the plain customer app: every admin page and `/api/admin`
  route answers `404` (the API before reading the session), the **Admin
  portal** sidebar row is hidden, `/admin` is not a protected prefix in the
  proxy (so it 404s instead of redirecting to sign-in), and
  `/api/cron/invoices` answers `404` and bills no one. The customer dashboard
  never reads the flag. It is inlined at build time: set it per environment in
  Vercel and redeploy. The role checks below still apply when it is on.
- A superadmin is an account with `role: "superadmin"` on `users/{uid}`. Roles
  are set in the Firebase console; the portal cannot change them.
- After sign-in a superadmin lands on `/dashboard` like everyone else. The only
  difference in the app is one extra sidebar row, **Admin portal**, above
  Settings (`adminNavigationItem`, shown when the flag is on and
  `isSuperadmin(user)`).
- Three role gates behind the flag, each enough on its own:
  1. Every `src/app/admin/**/page.tsx` calls `await requireSuperadmin()`
     (`src/lib/admin/require-superadmin.ts`), which answers `notFound()` while
     the flag is off and to anyone else. It is called in each page, not a layout, because layouts do
     not re-render on client navigation.
  2. Every `src/app/api/admin/**/route.ts` is wrapped in `withSuperadmin`
     (`src/lib/api/with-superadmin.ts`), which re-reads the role from Firestore
     (the session copy can be an hour old) and answers `404`, not `403`.
  3. `firestore.rules` grants the reads to `isSuperadmin()` only.
- `src/lib/admin/admin-pages.test.ts` fails if a page or route skips its gate.
- With the flag on, `/admin` is in the proxy's protected prefixes, so
  signed-out visitors go to sign-in first.
- The dev auth bypass user has role `special`, so the portal 404s under it. Sign
  in with a real superadmin account to test.
- A superadmin session lasts **4 hours** from sign-in, not the 24 hours of a
  customer's, and nothing extends it (`sessionDeadline`, see
  `docs/firebase-auth.md`, "Session lifetime"). The sign-in page then says "Your
  session expired. Please sign in again."

### Hardening not built yet

Two further steps would tighten the portal. Neither is needed to go live, and
each has a cost, so they are written down rather than built.

- **Recent re-authentication for sensitive actions.** Ask for the password again
  before an action such as sending an invoice run or marking an invoice paid, if
  the last sign-in or password check was more than about 10 minutes ago.
  `POST /api/auth/reauthenticate` already re-checks a password without extending
  the session, so the work is a "last verified" time in the session and a check in
  `withSuperadmin` for write methods. It matters more as admin write actions
  (plan changes, suspensions) are added.
- **Multi-factor sign-in for superadmins.** Firebase Auth supports it, but it needs
  the Identity Platform upgrade, which can cost money beyond the free tier, and a
  second-factor step in the sign-in flow (and the Java API if it serves sign-in).
  Decide on the cost first; the code follows.

## Shell

`AppShell` takes `area="admin"`: the sidebar shows `adminNavigationSections`
(Overview; People: Users, Invoices, Documents, Sharing; Content: Templates, Marketplace banner, Plans; Engagement: Feedback, Newsletter, Promotions, Notifications; Platform: System, Audit log) with **Open app** at the foot,
and the customer banners (promo, launch, verify email, onboarding) are left out.
Each admin page keeps the banner tone of the app area it looks after
(`pageThemes` in `app-shell.tsx`). Sharing's row and pages disappear when
document sharing is switched off.

## Pages and data

| Route | Data | Source |
| --- | --- | --- |
| `/admin` Overview | Accounts, plans, feedback, sign-ups: real. Document mix: sample | `/api/admin/account-counts`, `/api/admin/feedback`, `/api/admin/audit` |
| `/admin/users`, `/admin/users/[uid]` | Real | `/api/admin/account-list`, `/api/admin/users/{uid}` |
| `/admin/plans`, `/admin/plans/[id]` | Plan cards real and editable (see Plan cards); counts and features real; change history sample | `/api/admin/plans`, `/api/admin/account-counts` + `getPlanFeatures` |
| `/admin/invoices`, `/admin/invoices/[id]` | Real: subscribers, this month's status, runs, sending, every invoice (see Invoices) | `/api/admin/billing-accounts`, `/api/admin/invoices`, `/api/admin/invoices/history` |
| `/admin/templates` | Real (what customers see) | `/api/templates` |
| `/admin/marketplace-banner`, `/admin/marketplace-banner/[id]` | Sample, editable in-session (see below) | `marketplace-banner/dummy-data.ts`, `admin-banner-store` |
| `/admin/documents` | Sample | `documents/dummy-data.ts` |
| `/admin/sharing` | Sample totals only (see Privacy) | `sharing/dummy-data.ts` |
| `/admin/sharing/[id]` | Sample support lookup: status only, after a recorded reason | `sharing/dummy-data.ts`, `admin-share-lookup-store` |
| `/admin/feedback` | Real: totals, type tabs, search and sort over a `DashboardList`; the message opens beside the list (a `SidePanel` on phones), with Reply by email and Open account | `/api/admin/feedback` |
| `/admin/newsletter` | Real, with CSV export; the "also have an account" count is made on the server | `/api/admin/newsletter` |
| `/admin/promotions`, `/admin/promotions/[id]` | Campaigns start from the real registry (`promo-codes.ts`), editable in-session; usage sample | `promotions/dummy-data.ts`, `admin-promotions-store` |
| `/admin/notifications` | Push flag real; devices and sends sample | `notifications/dummy-data.ts` |
| `/admin/system` | Real: flags, config checks (presence only), version, administrators | `/api/admin/system` |
| `/admin/audit` | Real: every admin request, 50 a page, newest first | `/api/admin/audit` |

Every sample area shows an `AdminSampleNotice` and is listed in
`src/lib/admin/sample-data.ts`.

## Marketplace banner

Two pages, matching the "Marketplace banner flow" row of the design canvas:

1. **Slides** (`/admin/marketplace-banner`): the live banner exactly as customers
   see it (the real `MarketplacePromoCarousel`), then `TabMenu` tabs Live /
   Scheduled / Drafts and one `DashboardList` row per slide. Live slides are
   reordered with up/down arrows (`moveSlide` skips slides of another status).
   The row's ⋮ menu holds Duplicate (opens the copy as a draft), Hide from
   banner or Open to publish, and a red Delete behind a `ConfirmDialog`.
2. **Slide editor** (`/admin/marketplace-banner/[id]`, `new` for a blank draft):
   the form in three sections (Words, Look, Button and timing) beside a sticky
   live preview (the real `MarketplacePromoSlide`, desktop or phone). Colours,
   images and icons are picked by sight (`AdminChoiceGroup`); the button opens a
   page from `bannerDestinations`, never a typed URL. Publishing validates
   (`validateBannerSlide`), then confirms where the slide will appear. A live
   slide offers Hide from banner and Save changes instead of Save draft and
   Publish.

Status is derived, never stored: `getSlideStatus` turns `state` and the
optional Show from / Until dates into draft, scheduled, live or ended. Both
pages share `useAdminBannerStore`, which starts from the sample slides and lasts
for the browser session.

## Invoices

Invoice runs bill monthly subscribers: accounts on Silver ($12) or Gold ($29),
priced by `monthlyPlanPrices` in `src/lib/admin/invoices/subscriber-invoice.ts`.
There is no billing-interval field yet, so every paid account counts as monthly.

There is no payment system either. A superadmin invoices subscribers every
month, checks each payment by hand, marks the invoice paid in the portal, and
changes the plan by hand on the account.

**Pages.** `/admin/invoices` shows, top to bottom:
- Stat tiles: subscribers, billed each month, next send, awaiting payment
  (total of unpaid invoices; a count when an older one has no stored amount).
- **Subscribers in {month}** (`AdminSubscriberBillingList`): every Silver and
  Gold account with plan, price and this month's invoice status from
  `subscriberMonthStatus` (`src/lib/admin/invoices/subscriber-billing.ts`):
  *Paid*, *Unpaid* (sent, awaiting payment), *Scheduled* (a run sends it later this month), *To send* (its day
  has come; the next daily send or Send now emails it), *Sending*, *Failed*,
  *Undeliverable*, or *Not invoiced* (no published run covers the plan, or this
  month's run went out before the account joined). A row opens the account.
- **Invoice runs**, each opening the editor.
- **All invoices** (`AdminInvoiceHistoryList`): every invoice ever sent,
  newest first, with number, run, subscriber, period, amount, plan and
  payment, from `GET /api/admin/invoices/history`. A sent invoice is *Unpaid*
  with **Mark paid**, or *Paid* with the date, the reference and **Undo**;
  others show their send status.

**Marking paid.** **Mark paid** opens `AdminInvoicePaymentDialog`, which asks
for an optional payment reference (up to 200 characters) and confirms. It calls
`PUT /api/admin/invoices/{id}/sends/{issueDay}_{uid}/payment` with
`{ paid: true, note }` (or `{ paid: false }` for **Undo**), which
`setInvoicePayment` stores as `paidAt`, `paidBy` (the caller) and
`paymentNote` on the send record. Only `sent` invoices can be marked (409
otherwise). The rules allow a superadmin to change those three fields, and
nothing else, on a `sent` record, with `paidBy` set to themself; Undo deletes
them. Marking paid does not change the plan: do that on the account.

The account page (`/admin/users/[uid]`) has a **Billing** card
(`AdminUserBillingCard`: plan, price, this month's status, last invoice, and
how many invoices await payment with their total) and the account's own
**Invoices** list (`/api/admin/invoices/history?uid=`), with the same Mark paid
action.

`/admin/invoices/[id]` (`new` for a blank draft)
is the editor (`AdminInvoiceRunEditor` loads, `AdminInvoiceRunForm` edits):

1. **Who**: run name, and all monthly subscribers, Silver only or Gold only.
2. **When**: every month on a day (1 to 28), once on a date, or send now.
3. **Invoice**: the design (any marketplace invoice template), number prefix,
   due period, then the app's own `TemplateForm`, so a superadmin fills the
   invoice exactly like a user fills a document. Fields that differ per
   subscriber (`perSubscriberKeys`: recipient, number, dates, subtotal, total)
   show as `AdminLockedField`. Line items added here go under each
   subscriber's plan line.

The preview is the real `TemplateDocument` filled by `subscriberInvoiceValues`:
the run's values, the recipient through the editor's `clientPrefillValues`
(via `accountAsClient`), number `PREFIX-YYYYMM-XXXXXXXX`, and totals recomputed.

**Storage.** `invoiceRuns/{runId}` (superadmin read, create, update; never
delete) and `invoiceRuns/{runId}/sends/{issueDay}_{uid}`, one record per
invoice emailed. Each record stores the invoice's number, `plan` and `amount`
(total as emailed) when it is claimed; the rules keep those three fixed after.
Records from before `plan` and `amount` existed show "—". The history route
lists every run's `sends` in parallel: fine at today's size, a paged query past
a few thousand records. Saving (`POST`/`PUT /api/admin/invoices[/id]`) never writes
the send history (`lastIssueDay`, `lastSentAt`, `sentCount`), so an edit cannot
make a month send twice. Rules tests: `tests/firestore-rules/invoices.rules.test.ts`.

**Sending.** `sendInvoiceRun` (`src/lib/invoices/send-invoice-run.ts`) emails
each subscriber `InvoiceEmail` (the invoice in the body; the PDF export only
runs in the browser) through `sendEmail`. It never bills anyone twice:
- **Claims.** `claimInvoiceSend` creates `sends/{issueDay}_{uid}` as `pending`
  before the email (only one caller can create it). A `pending` record is never
  resent: while fresh it belongs to the send in progress, and after 15 minutes
  it counts as *needs review* (the email may have gone). A `failed` record is
  retaken only through an `updateTime` precondition, up to 3 attempts, then it
  needs review too. `blocked` and invalid addresses are settled `undeliverable`
  and never retried. Settling a record another send already settled is ignored.
- **Idempotency key.** Hashed from run, day and account, so even a retry of
  the same email within Resend's 24 hours delivers once.
- **Numbers.** `PREFIX-YYYYMM-XXXXXXXX`, the reference hashed from run and
  account: stable across retries and renames, different between runs. A
  retried claim reuses the number stored on its record.
- **Days.** `dueIssueDay` compares months for monthly runs, so moving the day
  of the month after a send cannot bill that month again; `PUT` refuses a
  change of schedule kind once a run has sent. `lastIssueDay` only moves on
  when nothing is left to retry.
- **Time.** Each call stops between emails after 240 s (routes allow 300 s);
  what is left goes out on the next call. Emails are 550 ms apart.
  `sentCount` grows with an atomic increment.
- Outside Production the email allow-list still applies (those addresses come
  back `undeliverable`).

- **Send now**: `POST /api/admin/invoices/{id}/send`, as the signed-in
  superadmin, for a published send-now run not yet sent.
- **Scheduled**: Vercel Cron calls `GET /api/cron/invoices` daily at 06:00 UTC
  (`vercel.json`) with `CRON_SECRET`. It signs in as the billing account
  (`BILLING_ACCOUNT_EMAIL`/`PASSWORD`, a superadmin, the same trust model as
  `scripts/seed-templates.ts`) and sends every run `dueIssueDay` says is owed,
  catching up a missed day.

**To switch it on:** deploy the rules (`firebase deploy --only
firestore:rules`), create the billing account, give it `role: "superadmin"`,
and set `CRON_SECRET`, `BILLING_ACCOUNT_EMAIL` and `BILLING_ACCOUNT_PASSWORD`
in Vercel Production. Fill the real company details in a run's From section.

Not yet: changing a plan from the account page, an audit-log entry for Mark
paid (the record keeps who and when), filters on the invoice list, PDF
attachments, an audit-log entry per send, and a per-account billing interval. Invoicing our own customers is processing as the controller
for the subscription contract (DPA 2017 s.28(1)(b)(i)).

## Plan cards

The cards on the website's pricing section and the Subscription page are one
list, edited on **Plans** (`AdminPlanCatalog`) and stored as one Firestore
document, `planCatalog/current` (`src/lib/firebase/server-plans.ts`). Both
surfaces draw it with the shared `PlanCardList`, so a card looks the same
everywhere.

- **Edit** opens `/admin/plans/[id]` (`AdminPlanEditor`): name, tag, the line
  under the price, colour, hidden, price text (before, price, after) and the
  features, beside a live `PlanCard` preview. Saving confirms first.
- **Add plan** (`/admin/plans/new`) adds a *contact package*: its button reads
  "Contact us", and its ID is made once from its name (`makePlanId`).
- The ⋮ menu hides or shows a card; the arrows reorder. Only packages can be
  deleted. **Free, Silver and Gold** are account plans: what their accounts can
  do stays in code (`getPlanFeatures`, `canUseTier`), so they can be edited and
  hidden but never deleted, and editing their words changes no limit.
  Invoice amounts have their own prices.
- Every change saves the whole list (`PUT /api/admin/plans`, validated by
  `SavePlanCatalogSchema`: 3 to 12 plans, unique IDs, the three account plans
  present). The save carries the `updateTime` it was read with; a save from an
  out-of-date list answers 409 and the page reloads the list.
- Until the first save, and whenever the document can't be read or fails
  validation, every surface shows `defaultPricingPlans` from
  `src/lib/subscription/plans.ts`. The website reads the document signed out
  through `getPublishedPlans`, cached for up to five minutes under the
  `subscription-plans` tag, which each save clears.
- `firestore.rules`: anyone may get `planCatalog/current`; only a superadmin
  may write it, in their own name, with only `plans`, `updatedAt` and
  `updatedBy`; nobody may list or delete it (`tests/firestore-rules/plans.rules.test.ts`).
  Audited under the **Plans** area. Deploy them with
  `firebase deploy --only firestore:rules` before (or with) the release: until
  then the read is refused, the website quietly shows the plans in code (one
  warning per cache period), and the admin Plans page can't load or save.
- **Java API:** if the Java API serves `/api/admin/*` in an environment, it
  needs the same `GET`/`PUT /api/admin/plans` before this page can save there.

## Promotions

`/admin/promotions` lists every campaign with its status (Draft, Scheduled,
Live, Ended, from `getScheduleStatus` in `src/lib/admin/schedule.ts`, shared
with the Marketplace banner), a **New campaign** button and **Edit** on each
card. `/admin/promotions/[id]` (`new` for a blank draft) is the editor: Name,
Code and the line under it; Offer and a redemption limit; optional Starts and
Ends days; beside a preview of the real `PromoCodeCallout`. Publishing runs
`validatePromoCampaign` (a code, once normalised the way sign-up compares it,
may belong to one campaign only) and confirms. A live campaign offers Stop
campaign and Save changes. The ID is made once from the first name
(`makeCampaignId`) and never changes, because redemptions are stored under it.

Edits live in `useAdminPromotionsStore` for the browser session: sign-up still
matches codes against `src/lib/promo/promo-codes.ts`. To make it real, see
`promotions/dummy-data.ts` (a `promoCampaigns` collection read by the redeem
route, written by superadmins, with every write in the audit log).

## Privacy (Data Protection Act 2017)

The portal is designed to the Mauritius Data Protection Act 2017. The full
review, with every page, is the "Privacy review" board on the design canvas.

- **Two kinds of data.** Accounts (name, email, plan, sign-ins) are ours:
  Dokiments is the controller and admins may use them to run the service,
  within the s.21 principles. Documents, and the clients a user shares them
  with, are the user's: Dokiments holds them as a processor (s.2) and may act
  only on the user's instructions (s.31(4)). Using them otherwise makes us the
  controller for that use (s.31(5)), and disclosing them without lawful excuse
  is an offence (s.42).
- **Sharing is totals only.** `/admin/sharing` never lists a document, owner
  or recipient. Counts from 1 to 4 print "Fewer than 5"
  (`formatReportedCount`, `src/lib/admin/sharing/share-privacy.ts`). There is
  no export.
- **One share only on request.** `/admin/sharing/[id]` shows a share's status,
  dates and invite delivery after the admin records the support request it
  answers (`AdminShareLookupForm`, `useAdminShareLookupStore`), even when
  opened by URL. Recipients are numbered, and the title, contents, field values
  and signatures are never shown. It is read-only.
- **User detail** shows no document titles: documents are private to the
  account.
- `AdminPrivacyNotice` (teal) says on the page what is deliberately left out.

Still to do before go-live (from the review): a real audit log that also
records views, lookups and exports (s.22, s.33); exports limited to the needed
columns, with a reason; Notifications and Promotions as totals, with per-person
detail only on the user page; unsubscribed newsletter contacts reduced to a
hashed suppression entry (s.27, s.40); retention periods for feedback and
expired links; a named data protection officer (s.22(2)(e)); a breach plan
(72 hours to the Commissioner, s.25); and briefing every superadmin (s.31(6)).
This is a design review, not legal advice.

## Audit log

`withSuperadmin` records every request that passes its role and origin checks
in `auditLog/{id}`, in `after()` so it never slows or fails the request. An
entry holds the administrator's uid and display name, the method, an area, an
action, an ID from the URL (`All` for a list) and the time. It is built from
the method and path only (`describeAdminRequest`), never a body, token or email,
so a new admin route is recorded the day it is added; an area that
`describeAdminRequest` does not know yet is not recorded, so add it there with
the route. Reads of the log itself are not recorded.

`firestore.rules` lets a superadmin read the log and create an entry in their
own name, with a fixed set of fields, and lets nobody update or delete one.
Pages are 50 entries, keyed by time (`before`), so reading far back costs the
same as reading the newest page. Each admin request adds one small write.

Before any admin write route is added (plan change, suspend), check it is
described well in `describe-request.ts`: its action reads as a sentence.

The daily invoice job (`/api/cron/invoices`) does not go through
`withSuperadmin`, so it records itself: after it sends, `recordScheduledInvoiceRuns`
writes one entry per run it handled, such as "Scheduled invoice run: 12 sent, 1
failed", with the run ID as the target. The actor is the fixed "Scheduled invoice
send" (uid `system:invoice-scheduler`, a colon no Firebase UID can contain), not
the billing account, and the method is `SCHEDULED`. The job writes with the
billing superadmin's token, so `firestore.rules` accepts that one shape (Invoices
area, `SCHEDULED`, an action starting "Scheduled invoice run", not destructive)
under the scheduler's uid and refuses every other entry that does not carry the
caller's own uid. A failed write is logged and never changes what the job returns.

## Moving a sample area to Firestore

Each `src/lib/admin/<area>/dummy-data.ts` exposes one getter and says, in its
header comment, what is missing (a collection, a rule, a counter). To make an
area real: add the collection and its rule (with a rules test), add a
`server-admin-portal.ts` reader and an `/api/admin` route wrapped in `withSuperadmin`,
add a hook in `src/hooks/queries/` (`use-admin.ts`, or a `use-admin-<area>.ts` file of
its own, like `use-admin-invoices.ts` and `use-admin-audit.ts`, sharing the helpers in `admin-fetch.ts`), swap the view's getter for the hook inside
`AdminQueryState`, remove the notice, and delete the area from
`sampleDataAreas`.

- **Promotions**: `promoCampaigns/{id}` (read by the redeem route, write superadmin); `findPromoCode` checks it, with the registry as fallback, plus dates, state and cap.
- **Marketplace banner**: `siteContent/marketplaceBanner` (read signed in, write superadmin); `MarketplacePromoBanner` reads the live slides with today's code slides as fallback.
- **Sharing**: never open `sharedDocuments` to superadmins. Write the totals into a server-side aggregate (`stats/sharing`) and add `/api/admin/sharing/{id}` that returns `ShareLookup` fields only, refuses a lookup without a reason, and writes it to the audit log.
- **Documents, promo usage, push stats**: counters or aggregates written server-side; never open per-user collections or push endpoints to admins.

## Not in v1

No plan changes, suspensions or deletions (the audit log now exists, but no write route uses it yet; banner and promotion edits stay in the browser session until their areas are real),
no feedback statuses (the collection is append-only), no feature-flag toggles
(they are build-time environment variables), and no search or plan filter that
reaches past the pages already loaded on the users list (Firestore would need a
composite index, which this project does not deploy yet). The Users list pages
50 accounts at a time from `GET /api/admin/account-list` (`listAccountPage`),
newest first, ordered by `createdAt` then document ID with a cursor, so it needs
only single-field indexes. The plan tabs show exact Firestore counts, while the
tabs, search and sort work on the accounts loaded so far. A profile with no
`createdAt` cannot be ordered, so it is not listed; the first page carries a
`total` and the screen says how many accounts it could not list. Newsletter's
"Also have an account" tile and its per-row "Has an account" pill are worked out
on the server: `GET /api/admin/newsletter` looks the subscribers' addresses up in
Firebase Auth, which ignores the case of an address (a Firestore query on the
profile would miss an account saved as `Maya@x.com`), in batches of 100 with the
admin service account, and returns only the IDs of the subscribers that match as
`withAccount`. It is `null` (the tile reads "Not available" and the pills are
hidden) when no admin service account is configured, a lookup is refused, or
there are more than 3,000 subscribers to check; the subscriber list still loads. A subscriber
counts as having an account when Firebase Auth has one, even if its profile
document is missing. Six reads are narrow: Overview and Plans read `GET /api/admin/account-counts`
(`getAccountCounts`), which asks Firestore to count (a total, each plan and each
sign-up week, about 17 reads however many accounts there are) and returns
numbers only; Invoices and the invoice run editor read
`GET /api/admin/billing-accounts` (`listBillingAccounts`), which asks Firestore
for `role in [silver, gold]` and, with `invoiced=true`, adds accounts that have
an invoice on record so the history can still name someone who has left a paid
plan (it refuses past 5,000 paying accounts rather than return a partial list);
the System page asks Firestore for `role == superadmin`
(`listAdministrators`), and an account page reads only that account's feedback
(`listFeedbackForUser`).

## Deploying

Set `NEXT_PUBLIC_ADMIN_PORTAL_ENABLED=true` only in the environments that should
have the portal, then redeploy (the value is baked into the build).

The newsletter read rule and the `invoiceRuns` rules are new: run `npm run test:rules`, then
`firebase deploy --only firestore:rules`. Until then the Newsletter page shows
its error state.
