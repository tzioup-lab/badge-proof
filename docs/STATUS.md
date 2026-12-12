# Status and next steps

Last reconciled: 2026-12-10 (Europe/Paris). Start here when resuming maintenance.

## Current release: v0.4.0 background fill

[Badge Proof v0.4.0](https://tzioup-lab.github.io/badge-proof/) is live. **Fill background to cut edge** adds an optional solid colour behind a placed design, through the cut circle. On the 58 mm preset, the artwork can be sized for the face while the fill covers exposed areas out to the 70 mm cut line. The sheet preview, exported PDF and direct print use the same fill. **Save framing** remembers the colour for that design and badge size. Existing placements and backups without a fill continue to open as before.

[PR #12](https://github.com/tzioup-lab/badge-proof/pull/12) merged as `c71ba40`. Chromium, Firefox and WebKit passed on that commit. [Pages publication](https://github.com/tzioup-lab/badge-proof/actions/runs/48638627785) succeeded, and the live version and build `0.4.0-eeb7f74c5cdc` were verified. See [release verification](VERIFICATION.md#background-fill-v040-10-december-2026).

## Previous release: v0.3.1 library recovery

[Issue #9](https://github.com/tzioup-lab/badge-proof/issues/9) records a real installed Chrome/macOS failure: a closed database connection blocked imports, deletion, framing and PDF/printing. A fresh window found no stored designs. The closure/removal trigger remains unconfirmed.

The repair reconnects a closed handle without reloading the board, preserves placements when originals are missing, prevents incomplete PDF/backup output, and restores existing placements when matching originals are reimported. An explicit import or reviewed backup can recreate removed storage. The full isolated macOS/Chrome suite passes; [verification](VERIFICATION.md#closed-library-regression-4-december-2026) records the exact failing and passing cases.

The affected user's 18 originals have all been recovered and hash-checked. The exact 42 placements, including unrounded scale values, are in a portable backup outside the repository. Restoring the installed app and its seven-page print output must be verified separately before closing the incident. Do not publish the real designs or their recovery files.

**v0.3.1 is published.** [PR #10](https://github.com/tzioup-lab/badge-proof/pull/10) merged as `4984047`; [all main-branch engine checks](https://github.com/tzioup-lab/badge-proof/actions/runs/47420758047) and [Pages publication](https://github.com/tzioup-lab/badge-proof/actions/runs/47420954483) passed. Private recovery produced a verified seven-page A4 PDF with PrintScaling None and a complete portable backup; an isolated restore/reload retained all 18 originals and exact 42 placements. Actual installed-window import/update verification is pending the user's file selection. Keep #9 open until that check is recorded.

## Previous release: v0.3.0

**[Badge Proof](https://tzioup-lab.github.io/badge-proof/)** runs on free GitHub Pages. [Implementation PR #3](https://github.com/tzioup-lab/badge-proof/pull/3) is merged and [delivery issue #1](https://github.com/tzioup-lab/badge-proof/issues/1) is closed. v0.3.0 added the guided interface described below; v0.3.1 adds the storage recovery above.

The app imports supplied artwork, saves a local library and per-size framing, composes quantities across A4 pages, and exports clean/guided PDFs or prepares direct printing. It supports 25, 32 and 58 mm presets and French/English. It does not generate artwork or slogans; that remains a separate project.

The header offers an optional six-step guided walkthrough and independent written Help/FAQs in French and English. Upload and board controls are compact at phone/tablet widths. [Guidance issue #5](https://github.com/tzioup-lab/badge-proof/issues/5) is closed; [PR #6](https://github.com/tzioup-lab/badge-proof/pull/6) and the [dismissal-focus correction #7](https://github.com/tzioup-lab/badge-proof/pull/7) are merged. The correction prevents a queued close event from stealing the next keyboard action.

Offline preparation, portable backups and deferred app updates are implemented. The optional disk-backed local launcher remains available. Private originals and backups are excluded from the repository and published site.

Release verification is complete: [all three main-branch browser checks](https://github.com/tzioup-lab/badge-proof/actions/runs/45081671547) and [Pages publication](https://github.com/tzioup-lab/badge-proof/actions/runs/45081799177) passed for application commit `1e0da5e`. Live offline guidance, retained test artwork, A4 PDF export and the normal v0.2.0 → v0.3.0 update prompt were verified. The optional local interface is updated; private library files were preserved.

## Accepted decisions

| Topic | Current decision |
| --- | --- |
| Distribution | Free installable browser app; no paid Apple membership, signing or required hosting subscription. |
| Designs | Local to each browser/profile or installed-app storage context; no account, cloud library or automatic cross-device sync. |
| Transfer | Explicit `.badgeproof` export/import, including originals, framing, size tags, sheet layouts, quantities and language. Import updates matching designs, retains unrelated designs and replaces sheet settings. |
| Existing local tool | Preserve its `.library`; export through its updated Help UI. No silent cross-origin migration. |
| App updates | Check automatically; a complete new version waits for the user's reload. Preserve libraries and other windows' work. |
| URL import | Direct browser access when the source permits it; otherwise download/import a file. No public proxy. |
| Printing | Preserve physical geometry. Show A4 / margins None / Custom 100% guidance; the app cannot enforce driver settings. |

Changing browser/profile or using Safari's separate Dock app can open a different library. Install first, then import a backup. Clearing site data can delete its library; persistent-storage requests do not replace backups. See [the README](../README.md#your-library-and-backups).

## Next work, in order

1. **[Installed-app recovery #9](https://github.com/tzioup-lab/badge-proof/issues/9):** confirm the recovered backup was imported into the affected Chrome app, verify all 18 designs/42 placements, update to the current release, then verify framing, backup and print preparation. A ready PDF is already preserved privately. The check can proceed with the released app.
2. **Historical [manual acceptance #2](https://github.com/tzioup-lab/badge-proof/issues/2):** the issue is closed with its checklist checked, but its body also says native installation/physical sign-off is incomplete and contains no device/run comments. Do not infer missing hardware measurements from the tracker state. Record actual device/browser and measured results when running future acceptance. Green engine tests do not establish physical scale.
3. **Old disk-library transfer, if needed:** an earlier session exported and hash-checked the separate disk library. Preserve that source. Do not overwrite the current recovered browser board to repeat that migration without reviewing the import prompt.
4. Address concrete findings from those runs before expanding scope. Keep the optional local launcher as a fallback.

## Questions and candidates, not committed scope

There is no unanswered product decision blocking v0.3.0. The user asked how libraries work; the explanation was local libraries with manual backup/transfer, not a request to add cloud sync.

- If automatic cross-device access becomes a requirement, decide privacy, accounts, hosting cost and conflict behavior before proposing sync. Do not quietly introduce uploads.
- Selective design transfer or separate library/settings restore could make repeated transfers easier. Currently restore replaces sheet settings; no selective mode is implemented or promised.
- Optional local-launcher installation on clean Mac/Windows systems remains unverified. It is not a requirement for using the browser app and has no scheduled expansion.

## Maintenance and evidence

- [Verification](VERIFICATION.md) records test scope and live-release evidence; [distribution decision](BROWSER-DISTRIBUTION.md) explains storage, backup and update behavior.
- Use a feature branch/PR. Run checks relevant to the change; the GitHub Checks workflow runs Chromium, Firefox and WebKit with synthetic artwork. Never publish real designs, backups or `.library` data as evidence.
- The canonical remote is `tzioup-lab/badge-proof`. The ChatGPT Codex Connector is installed on `tzioup-lab` with this repository selected, and its repository write access was verified. Use the integration for branch and PR operations if the shell cannot reach GitHub. If writes return `403 Resource not accessible by integration`, check the installation on the organization. Public reads also work without that installation.
- Successful main-branch Checks trigger Pages publication of the exact checked commit. Verify deployment and live app before calling an application release shipped.
- No dependency or build work remains pending from this session. No repository credentials or machine-specific setup is required by end users.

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
