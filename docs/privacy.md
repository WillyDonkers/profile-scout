# Privacy and data flow

Profile Scout works without a login. The hosted application has no account database, advertising scripts or analytics SDK. You never need to give it access to Discord.

| Action | What happens |
| --- | --- |
| Editing | Local storage holds drafts, history, preferences and saved looks. IndexedDB holds imported files and rendered media. Cropping, GIF rendering and ZIP processing run on your device. |
| Finding artwork | Enabled providers receive the query through the Worker or, for AniList, directly from the browser. The optional Pinterest link sends the query when opened. |
| Previewing | Default avatars and cosmetic layers can load from Discord's CDN. Public artwork may load through the Worker or AniList. External services receive ordinary connection information. |
| Creating a link | The browser encrypts the selected profile fields, catalog references and cropped artwork before uploading one snapshot. The creating browser retains the complete link and a separate revocation key. |
| Opening a link | The browser decrypts the snapshot and creates a temporary editor. Its autosaves stay in memory. Saving a copy adds a new Library entry. |
| Exporting | A ZIP downloads to the device. A personal ZIP includes the profile text and source details. |

## What the link contains

Each snapshot uses a fresh AES-GCM key and initialization vector. The URL path and query identify the snapshot. The decryption key is in the fragment after `#`, which browsers omit from HTTP requests. Anyone who sees the full link can open it. Keep it out of bug reports, scanning services and public screenshots.

The server keeps encrypted data, an expiry time and a hash of the revocation key. The link can be used for 1, 24 or 168 hours. Reads check expiry and a scheduled alarm removes expired data. Revocation deletes the active snapshot. Neither operation can close an already open tab or recall saved copies.

Cloudflare may retain encrypted recovery data for up to 30 days. See [SQLite recovery storage](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/#point-in-time-recovery-pitr).

## Managing your data

Export important work first. In [Privacy](https://scout.donkers.cc/#privacy), revoke active links before clearing data. Removing browser storage also removes your local revocation keys. You can clear seen-image history independently and choose which providers receive searches.

Public searches can be cached for five minutes and public image responses for one hour. The hosted Worker uses IP-based rate limits. It does not cache profile snapshots in the public artwork cache.
