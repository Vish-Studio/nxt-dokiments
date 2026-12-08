# Rate limiting

What limits how often one client can call the app, why it is built this way,
and how to turn it on, watch it and turn it off. No new service or cost: the
edge limit is a Vercel Firewall rule (free on the Hobby plan) and the admin cap
is a small counter in the app.

## What is limited

| Where | Limit | Enforced by | Strength |
| --- | --- | --- | --- |
| `POST /api/auth/sign-in`, `/api/auth/sign-up`, `/api/auth/forgot-password` | 10 requests a minute per IP | Vercel Firewall rule (dashboard) | Real limit, at the edge, before any function runs |
| `/api/admin/*` | 120 requests a minute per signed-in administrator | `withSuperadmin` (`src/lib/api/admin-rate-limit.ts`) | Best effort, per server instance |

Firebase Auth also throttles repeated bad sign-ins on its own. The app already
turns its `TOO_MANY_ATTEMPTS_TRY_LATER` into "Too many attempts. Please try again
later." (`server-identity.ts`), so the edge rule mostly protects sign-up and
password reset, and shields Firebase from a flood.

## The Vercel rule (you create it; it is not in the code)

The Hobby plan allows **one** WAF rate-limit rule per project, keyed by IP, with a
fixed window of 10 seconds to 10 minutes and 1,000,000 requests included. Merging
code does not create it: set it up in the dashboard, under **Firewall**,
**Configure**, **New Rule**.

| Setting | Value |
| --- | --- |
| Name | `Limit sign-in, sign-up and password reset` |
| If, Request Method | equals `POST` |
| And if, Request Path | equals `/api/auth/sign-in`, `/api/auth/sign-up` or `/api/auth/forgot-password` (use "is any of", or three OR groups, whichever the dashboard offers) |
| Then | Rate Limit, Fixed Window |
| Time window | 60 seconds |
| Request limit | 10 |
| Key | IP |
| Action | **Log** at first, then **Too Many Requests (429)** |

Do not widen the path to all of `/api/auth/*`. The app calls `/api/auth/me` and
`/api/auth/refresh-verification` on ordinary page loads, and ten a minute would
lock real people out.

### Rolling it out

1. Create the rule with the **Log** action and publish it.
2. After a few days, open **Firewall**, pick the rule in the traffic grouping and
   look at which IPs would have been limited. A shared office or school network
   shows up as one IP with many real sign-ins.
3. If nothing real would have been blocked, edit the rule to
   **Too Many Requests (429)** and publish. If real people would, raise the
   limit (for example to 20) and look again.
4. To turn it off, disable or delete the rule and publish. Nothing in the app
   depends on it.

### Limits to know

- Counters are kept per region, so a client spread over several regions can
  exceed the limit in each.
- Hobby has one rule and only the IP and JA4 keys. A per-account limit needs a
  store such as Upstash Redis, which adds a service and a cost, so it is not used.

## The admin cap

`withSuperadmin` counts calls per administrator (by uid) in a fixed one-minute
window, and refuses the 121st with `429`, a `Retry-After` header and the message
"Too many requests. Please wait a moment and try again." It runs after the
session role check and before the Firestore profile read, so a runaway client
does not cost a read on every refused call. Refused calls are not written to the
audit log, and a non-administrator still gets `404` and is never counted.

It is memory in one server instance, and serverless runs several, each counting
on its own. So it stops a stuck client or a loop from running up the admin API
and the Firestore reads behind it, but it is **not a security control**: do not
rely on it against a determined caller. Memory is bounded at 1,000 tracked
sessions; when full it drops expired windows, then the oldest.

An admin page makes a handful of calls when it opens, so 120 a minute is far
above normal use. If it is ever hit in real work, raise `ADMIN_RATE_LIMIT`.

## What a limited person sees

A `429` from either source reads "Too many attempts. Please try again in a
minute." on the sign-in, sign-up and forgot-password forms, using the
`Retry-After` seconds when there are any. Vercel's block page is not JSON, so the
forms read errors through `readApiError` (`src/lib/http/read-api-error.ts`)
instead of parsing the body first.
