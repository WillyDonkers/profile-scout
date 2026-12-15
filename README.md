<p align="center">
  <a href="https://scout.donkers.cc/"><img src="static/preview-v3.png" width="100%" alt="Profile Scout — Design your Discord profile"></a>
</p>

<div align="center">

[**Open Profile Scout**](https://scout.donkers.cc/) &nbsp; · &nbsp; [Quick start](#quick-start) &nbsp; · &nbsp; [Privacy](https://scout.donkers.cc/#privacy) &nbsp; · &nbsp; [Releases](https://github.com/WillyDonkers/profile-scout/releases) &nbsp; · &nbsp; [Feedback](https://github.com/WillyDonkers/profile-scout/issues/new/choose)

[![Checks](https://github.com/WillyDonkers/profile-scout/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/WillyDonkers/profile-scout/actions/workflows/checks.yml)
[![Public beta](https://img.shields.io/badge/beta-v0.1.0-85e3d1?labelColor=192527)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-MIT-85e3d1?labelColor=192527)](LICENSE)

</div>

## Profile Scout

Profile Scout is a browser-based workshop for Discord profiles. Pair an avatar with a banner, see how it reads in chat, and compare different looks before you change anything in Discord.

> [!IMPORTANT]
> **No sign-in required.** Profile Scout never logs in to your accounts or changes your Discord profile. Never share passwords, verification codes, tokens or session cookies. [Account safety](SECURITY.md)

[VirusTotal homepage report](https://www.virustotal.com/gui/url/360d43e1a22aea8f71414e0655d19c552460d9cad2f968ff57d289633b1ba048/detection) · [December 15 scan and vendor warning](SECURITY.md#homepage-scan)

## Quick start

1. **Choose artwork.** Pick a starter, search the available sources or add an image from your device. Switch between Avatars and Banners to build a pair.
2. **Check the fit.** Adjust the crop and try a decoration. Pin up to three looks and compare them at different sizes.
3. **Open Studio.** Set your colors, name style and cosmetics. Use Motion studio to animate either image and preview the loop.
4. **Keep or share it.** Save a Library copy, export a ZIP for manual setup, or create a temporary link. The recipient can experiment without replacing either of their drafts.

The optional tour is available under **Help → Take the quick tour**.

| Find artwork | Studio |
| :--- | :--- |
| [![Starter banners beside a live profile preview](docs/images/gallery.png)](docs/images/gallery.png) | [![Studio with artwork, profile fields and size previews](docs/images/studio.png)](docs/images/studio.png) |
| **Motion studio** | **Share a look** |
| [![Avatar and banner tracks with animation controls](docs/images/motion.png)](docs/images/motion.png) | [![Style-only and full-profile sharing with a recipient preview](docs/images/share.png)](docs/images/share.png) |

## Sharing and privacy

Drafts, uploads and saved looks stay in your browser. **Share** creates one encrypted snapshot when you confirm. Style only leaves out your profile text. Full profile includes it. Check the artwork itself for personal details.

Links expire after one hour, one day or seven days. Anyone with the full link can save a copy. Revoke links from [Privacy](https://scout.donkers.cc/#privacy) in the browser that created them. [How data moves through the app](docs/privacy.md)

## Local development

Install Node.js 24 and Git, then run the following commands.

```sh
git clone https://github.com/WillyDonkers/profile-scout.git
cd profile-scout
npm ci
npm run dev
```

Open [127.0.0.1:8789](http://127.0.0.1:8789/). The development command builds the application, creates a local signing key on first use and starts Cloudflare's local runtime. No cloud account is required for local development.

| Command | Purpose |
| --- | --- |
| `npm run build` | Bundle the client and copy the public assets into `dist/`. |
| `npm run check` | Check formatting, build, run unit tests and validate the Worker configuration. |
| `npm run test:browser` | Run the browser suite with the local server running and Chrome installed. |

The [development guide](docs/development.md) covers project structure, testing and deployment.

## Project status

This is an independent public beta. Discord may display fonts, crops and animations differently. Catalog availability and prices are estimates. Search providers may temporarily limit requests. GIF processing works best in a current Chromium browser.

[Roadmap](docs/roadmap.md) · [Release notes](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Report a security concern](SECURITY.md)

## License and credits

The original code is available under the [MIT License](LICENSE). Artwork, fonts, catalog content and third-party software retain their own terms. See [credits and licenses](THIRD_PARTY.md).

Profile Scout is an independent project and has no affiliation with Discord.
