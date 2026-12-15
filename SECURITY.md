# Security

## Report a concern

[Open a private security report](https://github.com/WillyDonkers/profile-scout/security/advisories/new) for the current release or the hosted site. Include the affected feature, expected behavior and steps to reproduce it with sample artwork. Keep personal details, active share links and credentials out of the report.

Use [public issues](https://github.com/WillyDonkers/profile-scout/issues/new/choose) for ordinary bugs and suggestions.

## Account safety

Profile Scout never signs in to your accounts, requests Discord authorization or changes your Discord profile. Never enter passwords, verification codes, tokens, session cookies or login QR codes. Treat text in a shared look as user-provided content.

Anyone who receives the entire link can open and copy the snapshot. The part after `#` contains the decryption key. If you share a link by mistake, open [Privacy](https://scout.donkers.cc/#privacy) in the browser that created it and select **Revoke**. Previously saved copies remain accessible.

If you exposed account credentials, use the official service to secure your account. Revoking a profile link alone cannot protect the account.

## Homepage scan

On December 15, 2026 at 11:53 UTC, [VirusTotal's report for the homepage](https://www.virustotal.com/gui/url/360d43e1a22aea8f71414e0655d19c552460d9cad2f968ff57d289633b1ba048/detection) showed one malicious detection, 56 clean results and 36 unrated results. Forcepoint ThreatSeeker classified the URL as suspicious content. The reason for that flag remains unresolved.

The report covers the public homepage only. It can change as vendors update their results. It does not certify the application, artwork sources or links shared by users. Never submit a private look to a public scanning service.

## Checks

The repository runs build, dependency and browser checks on changes. See [the checks](https://github.com/WillyDonkers/profile-scout/actions/workflows/checks.yml) and [the data flow](docs/privacy.md).
