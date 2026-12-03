# Routing /api to the Java API

The Java API (`dokiments-api`) answers the same `/api/*` paths as this app's
own route handlers, with the same request and response bodies, status codes and
error shape. So switching to it changes no page or hook: a rewrite in
`next.config.ts` forwards `/api/*`, cookies and body included, and the browser
still only talks to this site. The code is in `src/lib/java-api/routing.ts`.

It is off unless `API_ORIGIN` is set. While `JAVA_API_FOR_EVERYONE` is off,
only a browser that opted in with a cookie is forwarded, so the Java API can be
tried on any environment, production included, without affecting anyone else.
This app's own routes stay in place, as the fallback and the way back.

## Switching it on

| Variable | Scope | Purpose |
| --- | --- | --- |
| `API_ORIGIN` | Server only, build time | The Java API's origin, for example `https://dokiments-api-abc.a.run.app`, or `http://localhost:8080` locally. Unset, nothing is forwarded. Must be `https://` (plain `http://` only on `localhost`) and an origin without a path, or the build fails. |
| `JAVA_API_FOR_EVERYONE` | Server only, build time | `"true"` forwards every browser. Otherwise only browsers with the opt-in cookie. |

Both are read by `next.config.ts` when the app is built, so changing either
needs a new deployment.

## Trying it in one browser

With `API_ORIGIN` set, open the site, then the browser's developer tools, and
add a cookie for the site: name `dokiments-java-api`, value `on`, path `/`.
From the next request on, `/api/*` goes to the Java API. Delete the cookie to go
back.

Both APIs use a session cookie named `dokiments-session` with a different
content, so switching signs you out once in each direction. Sign in again after
switching.

## The CSRF token

The Java API refuses a request that changes something (`POST`, `PUT`,
`PATCH`, `DELETE`) unless the `X-XSRF-TOKEN` header repeats the readable
`XSRF-TOKEN` cookie it sets. Another site can make a browser send the cookie
but can't read it, which is what makes this a defence. Every browser call to
`/api` goes through `apiFetch` (`src/lib/http/api-fetch.ts`), which adds the
header whenever the cookie is there.

A browser that has never received the cookie, such as a first visit straight
to the sign-in page, sends its first change without it. The Java API answers
`403` and sets the cookie on that same answer, so `apiFetch` sends that request
again, once, with the new token. This app's own routes never set the cookie, so
for them `apiFetch` behaves exactly like `fetch`.

## The route guard

`src/proxy.ts` decides whether a page needs a sign-in by reading the session
cookie. This app's cookie is a seal it can open; the Java API's holds only a
session ID, kept in Redis. So for a request the Java API serves, the guard
counts a session as signed in when `dokiments-session` is present and the
readable `dokiments-session-expiry` cookie, which the Java API also sets, is
still in the future. Like the guard's check of this app's own session, it is
optimistic: every API call checks the session for real.

## Locally

Run the Java API on your machine (in its repository, `./gradlew bootRun`, or
`docker compose --profile full up`), then start this app with
`API_ORIGIN=http://localhost:8080` in `.env.local`. To try it from a deployed
preview, expose the local API through an HTTPS tunnel (for example Cloudflare
Tunnel or ngrok) and set `API_ORIGIN` to the tunnel's address for the Preview
environment.

## The switch

Once the Java API is deployed and tested: set `API_ORIGIN` on the environment,
then `JAVA_API_FOR_EVERYONE=true`, and redeploy. Every user signs in again
once. To go back, unset `JAVA_API_FOR_EVERYONE` (or `API_ORIGIN`) and redeploy:
the data is the same Firestore, so nothing needs moving back.

## Company logos

The Java API must answer `GET /api/branding`, `PUT /api/branding/logo` and
`DELETE /api/branding/logo` exactly as this app does (`docs/branding.md`).
Logo files themselves are served at `/logos/*`, outside `/api`, so they are
always served by this app whichever backend answers `/api`.
