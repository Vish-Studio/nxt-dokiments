# Content Security Policy

What the browser may load, where the policy lives, how to read its reports, and the
steps to turn it from report-only into enforced. It costs nothing to run and keeps
every static page static.

## Where it lives

`buildContentSecurityPolicy` (`src/lib/security/csp.ts`) builds the policy and
`next.config.ts` sends it on every route as `Content-Security-Policy-Report-Only`.
In that mode the browser logs what it **would** block in the DevTools console and
blocks nothing, so a host we missed cannot break a page.

A second header, `Content-Security-Policy: frame-ancestors 'self'`, is already
enforced (it stops other sites framing the app). It stays separate: `frame-ancestors`
is not part of the built policy.

## What it allows

| Directive | Allows |
| --- | --- |
| `default-src` | the app's own origin only |
| `script-src` | own origin, inline scripts, and each configured tracker's script host |
| `style-src` | own origin and inline styles |
| `img-src` | own origin, `data:` and `blob:` (logo previews, PDFs), and each tracker's pixel hosts |
| `connect-src` | own origin and each tracker's reporting hosts |
| `font-src` | own origin and `data:` (fonts are bundled by `next/font`) |
| `frame-src`, `worker-src`, `media-src`, `manifest-src` | own origin (plus `blob:` for workers and media) |
| `object-src` | nothing: plugins are shut off |
| `base-uri`, `form-action` | own origin, so an injected `<base>` or form cannot redirect it |

A tracker's hosts are allowed only when its ID is set in the environment
(`NEXT_PUBLIC_GA_MEASUREMENT_ID`, `NEXT_PUBLIC_CLARITY_PROJECT_ID`,
`NEXT_PUBLIC_META_PIXEL_ID`), so an unused tracker stays blocked. The IDs are read
when the app is built, so changing one needs a new deployment, like every
`NEXT_PUBLIC_*` value. There is no bare `*`; the few wildcards are subdomains of
one tracker's own domain (`*.clarity.ms`, `*.google-analytics.com`,
`*.analytics.google.com`).

The browser never talks to Firebase directly: Firestore and Auth calls are made by
the server, and images and logos are served from the app's own origin. That is why
no Firebase or Storage host is listed.

### Why `'unsafe-inline'`

A nonce-based policy would be stricter, but Next.js can only apply a nonce when a
page renders on every request. That would turn the static marketing pages into
function invocations, which costs money. So scripts and styles allow
`'unsafe-inline'`. The policy is weaker against an injected inline script than a
nonce policy would be, but it still blocks scripts, requests, frames and forms to
any origin not on the list. If you later accept dynamic rendering, the builder is
the one place to change.

## Reading the reports

1. Open the site with DevTools open, on the **Console** tab.
2. Violations read "... violates the following Content Security Policy directive ...
   `[Report Only]`" and name the directive and the blocked address.
3. Visit the pages that matter, signed in and out: the home page, sign-in, the
   dashboard, a document, settings, and the admin portal. Click **Cookie settings**
   and **Accept all** so the consent-gated trackers load too.
4. Ignore messages that come from a browser extension (their source is
   `chrome-extension://...`).

### Known report: `unsafe-eval`

Every page logs "Evaluating a string as JavaScript violates ... 'unsafe-eval'". It
comes from zod, which probes whether `Function("")` works to choose a faster code
path and catches the failure. When the policy is enforced the probe throws, zod
catches it and uses its slower path, so nothing breaks. Do not add
`'unsafe-eval'` to silence it. (Calling `z.config({ jitless: true })` would stop the
probe; that is a separate change.)

### What the first check found

With all three trackers turned on, signed in and out, across the public pages, the
sign-in, sign-up and password reset forms, the dashboard, the marketplace, the
document, client and template lists, settings, subscription and the admin pages, the
only violation was the zod probe above. The check did not open a document editor,
export a PDF, upload a logo or use the share and sign pages, and it used
placeholder tracker IDs, so a tracker may contact more hosts with a real ID.
Browsing those in production catches what is left.

## Turning it on

1. Leave report-only running and browse production for a few days, as in the steps
   above, including a tracker consent choice both ways.
2. Add any legitimate host you see to the right tracker or directive in
   `csp.ts`, with a test, and deploy.
3. When a few days pass with no new legitimate violation, change the header's key in
   `next.config.ts` from `Content-Security-Policy-Report-Only` to
   `Content-Security-Policy`. Both can be sent at once, so you may keep a stricter
   candidate in report-only while the current one is enforced.
4. After deploying, check the home page, sign-in and the admin portal once more. To
   go back, change the key back and redeploy.

### Adding a host later

Put it in the right group at the top of `csp.ts` (`GOOGLE_ANALYTICS`, `CLARITY`,
`META_PIXEL`) for a tracker, or add a new group gated by its own configuration. Do
not widen `default-src`, and do not use `*`.
