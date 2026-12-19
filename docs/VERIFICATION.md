# Verification baseline

Last reconciled 2026-12-19 (Europe/Paris). [Current status and next steps](STATUS.md) records the active release and open checks.

## Workspace and library releases

| Version | Application commit | Verified public build | Evidence |
| --- | --- | --- | --- |
| v0.5.1, 19 December 2026 | `2c55b807` | `0.5.1-cfc25188e553` | [PR #26](https://github.com/tzioup-lab/badge-proof/pull/26) · [Main checks](https://github.com/tzioup-lab/badge-proof/actions/runs/50413809289) · [Pages](https://github.com/tzioup-lab/badge-proof/actions/runs/50414027041) |
| v0.5.0, 13 December 2026 | `8f10c8f` | `0.5.0-cf65972e290b` | [PR #25](https://github.com/tzioup-lab/badge-proof/pull/25) · [Main checks](https://github.com/tzioup-lab/badge-proof/actions/runs/49137585358) · [Pages](https://github.com/tzioup-lab/badge-proof/actions/runs/49137793104) |

- Chromium, Firefox and WebKit passed on both merged releases. Production HTML and service workers reported the build IDs above.
- `tests/workspace.cjs` verifies controls while scrolling, a 60-design gallery, preserved filters and selection, and French and English Settings. The v0.5.1 additions verify icon labels, placement of the two clear commands, and no clipped commands at 320 px in either language.
- `tests/board-edits.cjs` exercises single-slot and all-page clearing, undo and redo, full placement copy and paste, and adding or replacing a board from quantities. The browser suite tests artwork colour sampling and the bilingual walkthrough.
- `tests/browser-upgrade.cjs` starts with the published v0.4.0 build. Its offline reload after upgrading retains original bytes, saved framing, fill colours, queued quantities and the prepared board.
- Folder checks add ten external designs without changing the board and verify a restorable automatic backup. Chromium uses a simulated native picker and permissions with a real persisted browser filesystem handle. [Test log](https://github.com/tzioup-lab/badge-proof/actions/runs/50413809289/job/155546600523)

## Background fill v0.4.0 (10 December 2026)

- `tests/print-settings.cjs` uses a scaled-down synthetic design. Pixel checks on the exported PDF and direct-print raster confirm that the artwork is retained, the exposed wrap is filled, and the sheet stays white outside the cut circle.
- `tests/saved-framing.cjs` covers saved colour by badge size, batch reuse, one-off overrides, removal across copies and rejection of invalid colours in the disk-backed app. `tests/browser-app.cjs` covers placement and saved-framing colours through portable backup/restore, with original hashes and legacy framing preserved.
- [PR #12](https://github.com/tzioup-lab/badge-proof/pull/12) merged as `c71ba40`. [Chromium, Firefox and WebKit checks on main](https://github.com/tzioup-lab/badge-proof/actions/runs/48638355810) passed. [GitHub Pages](https://github.com/tzioup-lab/badge-proof/actions/runs/48638627785) published that commit. The live header showed v0.4.0 and the live service worker reported `0.4.0-eeb7f74c5cdc`. The user confirmed the feature worked in the hosted app.

## Closed-library regression (4 December 2026)

[Issue #9](https://github.com/tzioup-lab/badge-proof/issues/9) tracks an installed Chrome/macOS window whose imports, deletion, framing and PDF/printing failed with `IDBDatabase: The database connection is closing.`

- **Before:** `tests/storage-recovery.cjs` deliberately closes the actual connection and reads an original through the real library API. It reproduced the reported `InvalidStateError` exactly.
- **After:** a fresh connection preserves original bytes and saved framing across repeated closures. Only transaction creation retries, once; started writes are not replayed. A deleted database is distinguished from a closed connection; explicit import/restore can recreate storage.
- The browser regression closes the live handle before opening the framing dialog and exporting a portable backup, without a reload. Layout, scale and original-byte equality are asserted.
- A separate regression starts with saved placements and no matching originals: the board survives, PDF and incomplete backup are refused, and reimporting the original restores its placements without adding copies or changing framing. Before the importer fix, this test caught an unwanted extra default-scale copy.
- The macOS/Chrome archive, framing, print-settings and browser suite passed. These use synthetic files and isolated browser profiles. The affected user's private recovery is separate and is not established by this test result.

The original reason Chrome closed/removed storage is not confirmed. Preserve an affected live window before reloading. Do not clear site data, reinstall the app or treat an empty replacement window as a safe migration. Recovery artifacts and real artwork must remain outside GitHub.

**Publication:** [PR #10](https://github.com/tzioup-lab/badge-proof/pull/10) merged as `4984047`. [Main Chromium/Firefox/WebKit checks](https://github.com/tzioup-lab/badge-proof/actions/runs/47420758047) and [Pages publication](https://github.com/tzioup-lab/badge-proof/actions/runs/47420954483) passed. The public assets were read back as build `0.3.1-607be5666bbc`, with matching service-worker version and recovery code. A private full-size recovery restored all 18 hash-matched originals and exact 42 placements, survived a fresh isolated-browser reload, and produced a seven-page A4 PDF with PrintScaling None. Verification in the user's installed app is still pending their backup-file selection; no physical print measurement is claimed.

## Verified locally on macOS / Chrome

- Importing PNG, JPEG, WebP and PDF artwork; original bytes retained.
- Disk library persistence, cached thumbnails and lazy original-file loading.
- Search, intended-size tags and a 42-design scrolling library with reachable controls.
- Quantities 5 + 10 + 20: two A4 pages at 25 mm; six pages at 58 mm.
- Multipage clean PDF export and browser print layout.
- Effective resolution: approximately 455 PPI for a high-resolution bitmap in a native PDF, 43 PPI for a deliberately low-resolution PDF fixture, and separate recognition of vector-only content.
- Crop dragging, zoom and resolution advice; warning when shrinking leaves insufficient bleed.
- Direct HTTP/HTTPS image/PDF imports; webpage and unsupported-scheme rejection.
- French/English interface and a narrow 390 px viewport.
- Saved framing reused in a new circle, in a fresh browser with no local layout data, and in quantity batches. Separate 58 mm and 25 mm crops remain independent. Original source SHA-256 is unchanged.
- Missing/corrupt vendor detection, offline failure, checksum rejection, package repair and simulated missing-Python Mac startup.

## Printing feedback and regression

A user reported that a printed 50 mm scale bar measured approximately 47 mm with default print settings. Both screenshots used Letter paper for A4 artwork. Removing margins restored scale but sent the bar onto another page.

The regression reproduced two-page overflow with a Letter override; A4 with zero margins retained one page. The Print action now shows explicit A4 / None / Custom 100% settings and the expected page count. One- and two-page A4 layouts were checked without extra scale-bar pages.

## Included repeatable checks

- `bootstrap_check.py`: isolated dependency repair and Mac launcher simulation.
- `tests/saved-framing.cjs`: per-size disk persistence, new-copy and batch reuse, thumbnail framing, invalid-value rejection and original byte preservation.
- `tests/print-settings.cjs`: bilingual print reminder, cancellation, mobile layout, reproduced Letter overflow and correct one-/two-page A4 output.
- `tests/storage-recovery.cjs`: closed-handle reconnection, exact original/framing retention, deleted-library detection, explicit recovery and incomplete-backup rejection.
- `npm test` starts a temporary server and library for the archive, folder storage, storage recovery, saved framing, print settings and browser-app checks.

Earlier broad integration checks were performed in the development workspace. Their private artwork and machine-specific scripts are not included in this repository.

## Remaining manual acceptance

Historical [issue #2](https://github.com/tzioup-lab/badge-proof/issues/2) is closed with checked items, while its body still says these runs are incomplete and has no device/result comments. Treat its tracker state as ambiguous evidence. The following hardware checks still require an actual reported run:

- Safari Add to Dock on macOS Sonoma 14+ and Chrome/Edge installation on Windows, including offline reopening and backup import.
- A subsequent deployed version: defer then accept its update on each OS; verify retained originals, framing and settings.
- In desktop Windows Chrome or Edge, sample a colour from artwork and try the native screen picker. Verify the originals and backup folder permission and reconnect prompts in the installed app.
- Physical printing: measure the 50 mm bar and relevant circles, check page count, cut and press a badge.
- Inspect lettering, contrast and important detail placement for each design; numerical resolution does not prove visual suitability.

Optional local-launcher limitations are separate: the missing-Python Windows flow has not run on Windows hardware, and an actual clean-Mac Python installation has not been performed (the latter was simulated). Neither is required by the browser app.

## Browser app release (2026-11-22)

The free browser route replaces the proposed paid Mac-signing route. Installation and update instructions are in the README. Nothing is uploaded from the design library.

`tests/browser-app.cjs` serves the production static build under `/badge-proof/` and uses synthetic files in isolated browser profiles. Locally exercised Chrome and WebKit (Safari engine); GitHub Checks also runs Chromium, Firefox and WebKit on Linux.

Verified behaviors:

- Browser library persistence and byte-identical PNG/PDF originals; per-size reusable framing; quantities and multipage layouts.
- Atomic source/metadata storage as binary buffers. A reproducible WebKit Blob-write error motivated this storage choice. Schema-v1 development records upgrade with original hashes and framing intact; no v1 schema was publicly deployed.
- Original disk-library export to browser import without deleting the source, including original hashes and saved framing.
- New ZIP-based `.badgeproof` export/import, legacy JSON import, damaged-file rejection and standard Python ZIP-reader interoperability. `tests/archive.cjs` checks a synthetic archive exceeding 512 MiB and rejects ZIP32 overflow before download.
- Native IndexedDB transaction aborts during initial import and restore: no partial entries after reload, previous originals/crops retained. This simulates interrupted writes, not physical disk exhaustion.
- Panorama fit-safe framing below 10% survives saved framing and backup roundtrip.
- Offline document reload, original loading, clean PDF export and direct-print document generation. Exported pages measure 210 × 297 mm. WebKit offline tests disconnect the test origin's sockets, avoiding a driver-specific offline-toggle navigation error.
- URL import when CORS permits; clear download/import fallback when blocked. The expected WebKit access-control error is isolated in the test; other page errors fail it.
- Two sequential application versions: background detection, Later, explicit reload, retained originals/layouts, print guard and another window's unsaved input retained.
- An integrity-invalid next release is refused; the previous version still opens offline.
- English/French UI and 390 px viewport without horizontal overflow. No artwork POST requests occur.

These engine checks do not certify Safari's Add to Dock flow, a Windows app installation or actual printer output. Those remain manual acceptance checks. The optional Python-launcher checks above are separate from the browser app, which needs no Python.

## v0.2.0 publication (historical)

- [Merged-main Checks](https://github.com/tzioup-lab/badge-proof/actions/runs/45056554078): Chromium, Firefox and WebKit passed for application commit `29cb01d`.
- [Pages publication](https://github.com/tzioup-lab/badge-proof/actions/runs/45056659110): succeeded for that checked commit.
- Live HTTPS v0.2.0: isolated Chrome profile, synthetic PNG import, seven-copy/two-page 58 mm layout, offline reload and clean PDF export. Both exported pages measured 210 × 297 mm; zero page errors and artwork POST requests. Hosted `.mjs` used `text/javascript`.
- Existing local interface: portable backup exported and original SHA-256 values checked. Every disk-library file hash remained unchanged. User-library import into the hosted browser app was not confirmed; automated migration coverage above used isolated test data.

Evidence is also linked from [delivery issue #1](https://github.com/tzioup-lab/badge-proof/issues/1). No real artwork or portable library backup is committed to this public repository.

## Guided help and compact workspace (v0.3.0)

[Issue #5](https://github.com/tzioup-lab/badge-proof/issues/5) defines this change. The six-step nonmodal walkthrough is optional and does not write library or sheet data. Written Help is independent and retains backup/update controls. General design advice moved into Help to reduce space above the sheet; actionable low-resolution warnings remain visible.

`tests/guidance.cjs`, called by the production-build browser suite, checks French/English tour navigation, Escape/focus restoration, independent FAQ access, keyboard file-picker access, unchanged saved preferences, live warnings, 320/390/768/1000/1440 px layouts and exclusion from print output. The upload box measures about 61 px versus the previous roughly 130 px. A deterministic regression also dismisses the tour and focuses upload in the same task: the queued dialog close event must not steal the next keyboard action. The update test also refuses reload while the walkthrough is open. New guidance assets are included in the offline asset manifest; the existing offline, backup, multi-window update, corrupt-update and exact-A4 print tests continue to run.

Local Chrome and WebKit runs passed these behaviors and the existing regressions. GitHub Checks runs all three engines and retains synthetic screenshots under `test-results/<engine>/`. OS installation and physical printer acceptance remain #2; this UI change does not complete those runs.

### v0.3.0 publication and session closeout

Verified 2026-11-23 (Europe/Paris):

- [Final main Checks](https://github.com/tzioup-lab/badge-proof/actions/runs/45081671547): Chromium, Firefox and WebKit passed for application commit `1e0da5e`, including the deterministic dismissal/focus regression. [Pages publication](https://github.com/tzioup-lab/badge-proof/actions/runs/45081799177) succeeded for that commit.
- Live HTTPS: the v0.3.0 header, six-step walkthrough and independent written FAQs worked offline after a fresh document reload. A synthetic saved design remained available; the clean PDF measured 210 × 297 mm; no page errors or artwork POST requests occurred.
- An existing v0.2.0 verification tab found the update through Help, then loaded v0.3.0 through the normal reload prompt. This is browser-update evidence, not Safari Dock/Windows installation sign-off.
- The optional local UI was updated without modifying its library files. The delivery record is in [issue #5](https://github.com/tzioup-lab/badge-proof/issues/5). At the time, manual installation and print acceptance were tracked in [issue #2](https://github.com/tzioup-lab/badge-proof/issues/2).

See the [current release and open work](STATUS.md).
