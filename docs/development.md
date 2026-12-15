# Development

Use Node.js 24, npm and a recent Chrome installation. From the repository root, run `npm ci` and `npm run dev`. The application opens at [127.0.0.1:8789](http://127.0.0.1:8789/). Use `npm run build` after client changes and refresh the page.

## Project layout

| Path | Responsibility |
| --- | --- |
| `src/app.js`, `src/core.js` | Editing, autosave, browser storage, crops and exports |
| `src/profile.js`, `src/room.js`, `src/tray.js` | Profile layouts, device previews and comparison |
| `src/motion.js`, `src/effects.js`, `src/encode.js` | Timeline, rendering and GIF encoding |
| `src/sharing.js`, `src/links.js` | Consent, encryption, validation and copy isolation |
| `worker.mjs`, `links-worker.js` | Public artwork requests and expiring encrypted snapshots |
| `static/`, `fonts/` | Starter collection, interface assets and licenses |
| `items.json`, `measures.json` | Public catalog snapshot and preview measurements |

The normal build uses the supplied starters and catalog. Run `node build.mjs --art` only to regenerate the artwork. It rewrites the starter collection.

## Verification

Run `npm run check` before opening a pull request. With the local server running, use `npm run test:browser` in another terminal. Browser tests use isolated profiles and generated fixtures. Some checks depend on remote artwork providers and the Discord CDN.

The focused checks `node tests/tour-test.mjs` and `node tests/share-test.mjs` cover onboarding, sample profiles and link revocation. The latter creates and revokes short-lived snapshots in local storage emulation. Screenshots and rendered test files go in the ignored `qa/` directory.

## Hosting a separate instance

The app needs a Worker and a SQLite Durable Object for the share service. A static host alone cannot run the search or sharing endpoints.

1. Choose a unique Worker name and configure your own domain in `wrangler.jsonc`. Set independent rate-limit namespace identifiers for your account. Keep the storage binding and migration.
2. Update canonical links and social preview URLs in `static/index.html` for your host.
3. Use a unique production signing key with `npx wrangler secret put IMAGE_SECRET`. The generated development key in `.dev.vars` is for local use only.
4. Run `npm run check` and review the deployment target. Publish with `npx wrangler deploy` from this directory.

Only the Worker bundle and files in `dist/` belong in a deployment. The included workflow tests changes without deploying or using production credentials.
