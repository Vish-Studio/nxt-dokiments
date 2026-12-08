# Firebase Auth Setup

Dokiments uses Firebase Auth and Firestore through Firebase REST APIs, called
server-only from Route Handlers — the `firebase` client SDK is not used
anywhere in `src/`, and no auth tokens are ever sent to the browser.

## Environment Variables

Create `.env.local` in the project root:

```bash
FIREBASE_API_KEY=your-web-api-key
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
SESSION_SECRET=your-session-secret # openssl rand -base64 32
```

Then restart `npm run dev`.

## Firebase Console

1. Open Firebase Console.
2. Enable Authentication > Sign-in method > Email/Password.
3. Enable Firestore Database.
4. Create a `users` collection. User profile documents are written to `users/{uid}` after registration/sign-in.

## Google Sign-In Setup

Google sign-in reuses the same REST-only approach: a server-side OAuth 2.0
authorization-code redirect (`/api/auth/google/start` → Google → `/api/auth/google/callback`),
which exchanges the resulting Google identity token with Firebase's
`accounts:signInWithIdp` endpoint. No Google JS SDK runs in the browser.

```bash
GOOGLE_CLIENT_ID=your-google-oauth-client-id
GOOGLE_CLIENT_SECRET=your-google-oauth-client-secret
```

If someone signs in with Google using the same email as an existing
password account, Firebase auto-links the identities — both sign-in methods
resolve to the same `uid`. A user's `provider` field on `users/{uid}` (`"password"`
or `"google"`) is set once, at profile creation, and reflects how the account
was originally created — it is what gates the password-change UI in Settings.
When a password account is auto-linked this way, `linkedGoogle` is set to
`true` on that same document (purely informational — it powers a "Google is
also connected" note in Settings and never gates access).

## Session lifetime

A session lives for **24 hours from sign-in, absolutely**, and a **superadmin**
session for **4 hours**. This is a hard cap, not
an idle timeout: using the app does not extend it, so every user re-authenticates
at least once a day, and an administrator at least every four hours. It is separate from — and always wins over — the ~1 hour
Firebase `idToken` lifetime, which is still refreshed transparently in the
background.

The deadline is stored as `absoluteExpiresAt` on `SessionData`
(`src/lib/session.ts`), stamped once by `startSession` and never moved. It is
always sign-in plus 24 hours. `sessionDeadline` turns it into the deadline to
enforce: the same for everyone except a superadmin, whose deadline is sign-in
plus `SUPERADMIN_SESSION_MAX_AGE_SECONDS` (4 hours). It works that out from the
role in the session instead of stamping a second field, so it also covers
sessions signed in before it existed and an account promoted to superadmin while
signed in (the role in the session is refreshed with the Firebase token, within
about an hour). `isSessionExpired` uses it everywhere, including `proxy.ts`,
`withSession` and `requireSuperadmin`.

`absoluteExpiresAt` is deliberately **not** on `AuthSession` in
`src/types/auth.ts`. Every token-rotation path assigns a freshly-built
`AuthSession` over the session object, so keeping the field off that type makes it
structurally impossible for a refresh to reset the clock. Don't move it.

Two helpers in `src/lib/api/session-cookie.ts` own all cookie writes:

- `startSession` — sign-in, sign-up and the Google callback only. Starts the clock.
- `saveSession` — token rotation. Requires the caller to carry `absoluteExpiresAt`
  over, and re-seals with only the *remaining* time as the `ttl`.
- `destroySession` — sign-out and any expiry rejection.

The deadline is enforced independently in four places, so no single miss leaves a
session usable:

| Where | On expiry |
| --- | --- |
| `proxy.ts` | Redirect to `/sign-in?expired=1&next=…`, clearing both cookies |
| `withSession` (`src/lib/api/with-session.ts`) | `401` on every data route, before Firestore is touched |
| `GET /api/auth/me` | `401`, checked *before* any refresh attempt |
| `useSessionTimeout` (`src/hooks/use-session-timeout.ts`) | Client-side sign-out so an idle open tab doesn't sit there looking signed in |

### Cookies

| Cookie | Contents | Flags |
| --- | --- | --- |
| `dokiments-session` | Sealed session (tokens, user, `absoluteExpiresAt`) | `HttpOnly`, `SameSite=Lax`, `Secure` in prod, `ttl` = time left to the deadline: 24 h, or 4 h for a superadmin (iron-session derives `Max-Age` = `ttl - 60`) |
| `dokiments-session-expiry` | The deadline (`sessionDeadline`) as plain epoch-ms | **No** `HttpOnly` — the client reads it to schedule its own sign-out |

The plaintext cookie is a scheduling hint only. It is trivially editable, so every
authorisation decision reads the sealed cookie instead. Its name and reader live in
`src/lib/auth/session-expiry.ts` because `src/lib/session.ts` is `server-only`.

### Notes

- A superadmin who signed in before the four-hour limit shipped is signed out as
  soon as four hours have passed since *their* sign-in, which may be at the first
  request after deploying. Their browser's timer still holds the old 24-hour
  deadline, but the server refuses the session first and the app signs them out
  on the resulting `401`.
- This covers requests served by the Next.js app. When a request is routed to the
  Java API (`API_ORIGIN`, `docs/java-api.md`), that service owns the session and
  needs the same change.
- Sessions sealed before `absoluteExpiresAt` existed are treated as expired, so
  deploying this signs existing users out once.
- Under `DEV_AUTH_BYPASS`, the deadline is pinned to a far-future sentinel and the
  seal `ttl` is disabled, so local development is never interrupted.
- Sign-out still only drops cookies; it does **not** revoke the Firebase refresh
  token, which would need an Admin SDK call.

## Email verification

Password accounts are unverified until the user clicks the link Firebase emails
them. Verification only gates **receiving** shared documents (the Firestore rules
trust a recipient address only when the token's `email_verified` is `true`); an
unverified user can still sign in, create documents and share them.

- **Source of truth.** `AuthUser.emailVerified` is read from the Firebase ID
  token's `email_verified` claim (`readEmailVerified`, `src/lib/firebase/id-token.ts`)
  whenever the session is built or refreshed. It lives in the sealed session only,
  never in the Firestore profile. The token comes straight from Firebase, and the
  rules re-check the claim themselves, so the signature is not verified here.
  Google accounts arrive verified.
- **Sending.** `POST /api/auth/sign-up` always sends the verification email
  (regardless of the sharing flag); a failure is logged and never fails the
  sign-up. `POST /api/auth/send-verification` re-sends it. There is no server-side
  cooldown: Firebase's own throttle surfaces as `429`, and the dashboard notice
  adds a 60 s client-side cooldown.
- **Refreshing.** The claim only changes when a new token is minted, so
  `POST /api/auth/refresh-verification` forces a refresh, rewrites the cookie
  (keeping `absoluteExpiresAt`) and returns the updated user. The dashboard's
  "I've verified" button calls it.
- **Notice.** `VerifyEmailNotice` appears in the app shell only when
  `NEXT_PUBLIC_DOCUMENT_SHARING_ENABLED` is on and `emailVerified === false`. It is
  dismissible for the browser session (`sessionStorage`).
- **Profile.** Settings > My profile always provides an Email verification card,
  independently of the sharing flag and notice dismissal. Known statuses show a
  Verified or Not verified badge beside the sign-in email. Unverified and older
  sessions with unknown status can resend the email or check verification here;
  unknown status shows no badge until checked. These actions reuse the dashboard
  notice's feedback and 60 s client-side resend cooldown.
- **Existing sessions and users.** Sessions sealed before this change have
  `emailVerified === undefined`, which is treated as unknown (no notice) until the
  next sign-in or refresh — at most one day. Existing unverified users see the
  notice on their next sign-in.
- **Links.** Firebase's standard action page handles both verification and
  password-reset links; the verification email's `continueUrl` is
  `${NEXT_PUBLIC_SITE_URL}/dashboard`.

### Firebase console (manual, per project)

1. Authentication > Templates > Email address verification: review the sender and
   message.
2. Authentication > Settings > Authorized domains: add the domain of
   `NEXT_PUBLIC_SITE_URL`. Without it `accounts:sendOobCode` rejects the
   `continueUrl` and the Resend button reports an error.

## Promo codes at sign-in

The sign-in and sign-up forms carry an optional promo code, redeemed by the route
once the account exists — see [`docs/api-templates-documents.md`](./api-templates-documents.md#apipromo-redemptions)
for the data model and the once-per-account guarantee. Three things matter to the
auth flow specifically:

- **A promo code can never fail an authentication.** `redeemPromoCodeAtAuth`
  (`src/lib/promo/server-auth-promo.ts`) swallows every failure and reports it as
  `"failed"`, so a Firestore outage cannot turn a correct password into a `401`.
  The one boundary: this is about *redemption outcomes*, not about the request. A
  code past the 64-character ceiling (`MAX_PROMO_CODE`) fails `SignInSchema` /
  `SignUpSchema` like any other malformed field, so the sign-in never happens —
  unreachable from either form, since both promo inputs carry that ceiling as
  `maxLength`.
- **Google sign-in carries the code through the redirect.** `/api/auth/google/start`
  seals an optional `promoCode` into the same `dokiments-oauth-state` cookie as
  `state` and `next` (capped at 64 characters so an oversized value can't produce a
  cookie the browser refuses); the callback redeems it after `startSession` and
  appends `?promo=<outcome>` to its redirect. Google never sees the code. The field
  is optional on the sealed payload so cookies sealed by a previous deployment still
  unseal mid-flight rather than bouncing the user to the error page.
- **Nothing about the session changes.** Promo state lives in its own subcollection,
  not on `users/{uid}`, so it never enters `AuthUser` or the sealed session cookie —
  which is what keeps this feature clear of the "sessions sealed before field X
  existed are treated as expired" problem described above.

## Roles

Supported roles are:

- `superadmin`
- `free`
- `silver`
- `gold`
- `special`

New sign-ups are always created with the `free` role. Do not let clients promote themselves. Use the Firebase Console, Admin SDK, or a trusted Cloud Function to update a user's `role` field.

## Suggested Firestore Rules

These rules let users create/read their own profile, keep new accounts on the `free` role, and only let superadmins update roles.

```js
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() {
      return request.auth != null;
    }

    function isOwner(uid) {
      return signedIn() && request.auth.uid == uid;
    }

    function currentUserRole() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role;
    }

    function isSuperadmin() {
      return signedIn() && currentUserRole() == 'superadmin';
    }

    match /users/{uid} {
      allow read: if isOwner(uid) || isSuperadmin();

      allow create: if isOwner(uid)
        && request.resource.data.role == 'free'
        && request.resource.data.email is string
        && request.resource.data.displayName is string;

      allow update: if isOwner(uid)
        && request.resource.data.role == resource.data.role
        && request.resource.data.email == resource.data.email;

      allow update: if isSuperadmin();

      // Redeemed promo codes. `create` only — no `update` and no `delete` — which is
      // what makes "once per account" a database guarantee rather than an
      // application one. The doc ID is the campaign slug, so a second redemption is
      // an `update` and is refused here even if the route layer has a bug.
      match /promoRedemptions/{promoId} {
        allow read, create: if isOwner(uid);
      }
    }
  }
}
```

The authoritative copy of these rules is [`firestore.rules`](../firestore.rules) in
the repo root; deploy with `firebase deploy --only firestore:rules`. **Deploy the
rules before shipping code that writes a new collection** — until they land, every
write to `promoRedemptions` is refused with `PERMISSION_DENIED` and surfaces as a
`500`.

For stronger production RBAC, mirror roles into Firebase custom claims with the Admin SDK and verify those claims in backend endpoints or Firestore rules.
