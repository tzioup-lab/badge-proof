# Status and next steps

Last reconciled 2026-12-19 (Europe/Paris).

## Current release

**Badge Proof v0.5.1** is live on GitHub Pages as build `0.5.1-cfc25188e553`. It adds icons alongside command labels. **Vider ce cercle / Clear this circle** is beside Copy and Paste. **Vider la planche / Clear sheet** is beside Undo and Redo and applies to all pages for the current badge size. [Open Badge Proof](https://tzioup-lab.github.io/badge-proof/) · [PR #26](https://github.com/tzioup-lab/badge-proof/pull/26)

Application commit `2c55b807` passed Chromium, Firefox and WebKit. The deployed page and service worker both served the same build as the private preview. [Main checks](https://github.com/tzioup-lab/badge-proof/actions/runs/50413809289) · [Pages run](https://github.com/tzioup-lab/badge-proof/actions/runs/50414027041)

**v0.5.0** introduced sticky workspace controls, an expanded gallery, board history and slot editing, Add or Replace for quantities, artwork colour sampling, Settings, local folder linking and automatic backups. Its French and English walkthrough highlights each step. [PR #25](https://github.com/tzioup-lab/badge-proof/pull/25) · [Changelog](../CHANGELOG.md) · [Verification](VERIFICATION.md)

The [owner-private preview](https://badge-proof-pr25.leo335519.chatgpt.site/) uses a separate browser library. Check the version in the header when comparing builds. The hosted preview endpoint was verified for v0.5.1. The existing ChatGPT in-app tab had a reload error during the preview check.

## Open work

1. **Installed Chrome library recovery.** An isolated restore and reload preserved all 18 originals and all 42 placements. The verified seven-page PDF and portable backup are stored privately. Confirm the restore in the affected installed app, then check artwork, framing, backup and print preparation before closing the issue. [Open issue #9](https://github.com/tzioup-lab/badge-proof/issues/9) · [Recovery evidence](VERIFICATION.md#closed-library-regression-4-december-2026)
2. **Native browser and printer evidence.** The current browser suite verifies artwork sampling and uses a simulated folder picker. Record interactive Windows Chrome or Edge picker and folder-permission results when available. The historical install and physical-print issue is closed, with no device-level measurements recorded in the issue. [Issue #2](https://github.com/tzioup-lab/badge-proof/issues/2) · [Manual acceptance](VERIFICATION.md#remaining-manual-acceptance)

## Accepted decisions

| Topic | Current decision |
| --- | --- |
| Distribution | Free installable browser app; no paid Apple membership, signing or required hosting subscription. |
| Designs | Each browser profile or installed app has its own working library. A linked folder can exchange originals on supported desktop browsers while the app is open. |
| Transfer | `.badgeproof` archives include originals, framing, tags, sheets, quantities and language. Import updates matching designs, retains unrelated designs and replaces sheet settings. Opt-in automatic backups use a writable local folder. |
| Existing local tool | Keep its `.library` and use Settings to export a portable archive for the hosted app. |
| App updates | Check automatically; a complete new version waits for the user's reload. Preserve libraries and other windows' work. |
| URL import | Direct browser access when the source permits it; otherwise download/import a file. No public proxy. |
| Printing | Preserve physical geometry. Show A4 / margins None / Custom 100% guidance; the app cannot enforce driver settings. |

Changing browser/profile or using Safari's separate Dock app can open a different library. Install first, then import a backup. Clearing site data can delete its library; persistent-storage requests do not replace backups. See [the README](../README.md#your-library-and-backups).

## Maintenance and evidence

- [Verification](VERIFICATION.md) records test scope and release history. [Browser distribution](BROWSER-DISTRIBUTION.md) describes storage, backup and update behavior.
- Use a feature branch/PR. Run checks relevant to the change; the GitHub Checks workflow runs Chromium, Firefox and WebKit with synthetic artwork. Never publish real designs, backups or `.library` data as evidence.
- The canonical remote is `tzioup-lab/badge-proof`. The ChatGPT Codex Connector is installed on `tzioup-lab` with this repository selected, and its repository write access was verified. Use the integration for branch and PR operations if the shell cannot reach GitHub. If writes return `403 Resource not accessible by integration`, check the installation on the organization. Public reads also work without that installation.
- Successful main-branch Checks trigger Pages publication of the exact checked commit. Verify deployment and live app before calling an application release shipped.

### Prepare a browser app release

1. For a user-visible release, update `package.json` and both root version fields in `package-lock.json`. Add a dated `## VERSION - YYYY-MM-DD` section with user-facing notes to [CHANGELOG.md](../CHANGELOG.md).
2. Review **Visite guidée / Guided walkthrough** and **Aide / Help** against the candidate build in French and English. Check that the steps open and point to visible controls, and that FAQ instructions match the current labels and behavior. Update `guidance.js` and any related guidance tests when needed.
3. Run `python3 build_site.py`. Set `build` in `docs/release-review.json` to the ID written in `dist/.badge-proof-build`. For each guide, record `updated` or `reviewed-no-change` and a short note about the changes or what you verified. Example:

   ```json
   {
     "build": "0.5.0-0123456789ab",
     "tour": {"status": "updated", "notes": "Updated the quantity step in French and English."},
     "help": {"status": "reviewed-no-change", "notes": "Verified that installation and update instructions still apply."}
   }
   ```

4. Run `python3 check_release.py dist` and commit the review record with the release. Both automatic and manually triggered Pages publication run this check before uploading the built site. Any change to a published app asset changes the build ID and requires a review for that new artifact. Documentation-only changes keep the same build ID and can use the existing record. The previously deployed `0.4.0-eeb7f74c5cdc` build can be republished while bootstrapping this process.
