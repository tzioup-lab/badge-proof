# Changelog

## 0.4.0 - 2026-12-10

- Add a solid background behind an artwork crop all the way to the cut edge. The fill is visible on the sheet, in the exported PDF, and in direct printing.
- Save the fill colour with the framing for each badge size and reuse it for new copies. [Background fill release](https://github.com/tzioup-lab/badge-proof/pull/12)

## 0.3.1 - 2026-12-04

- Reconnect a closed library database without reloading the sheet. Keep prepared placements and framing if their originals go missing, and reconnect them when matching files are reimported.
- Flag missing originals before exporting an incomplete PDF or backup. [Library recovery release](https://github.com/tzioup-lab/badge-proof/pull/10)

## 0.3.0 - 2026-11-23

- Add an optional six-step guided walkthrough and written Help in French and English.
- Make the upload area and sheet controls more compact, and put the library in a collapsible panel on smaller screens. [Guidance release](https://github.com/tzioup-lab/badge-proof/pull/6)
- Restore keyboard focus promptly when the guided walkthrough closes. [Focus fix](https://github.com/tzioup-lab/badge-proof/pull/7)

## 0.2.0 - 2026-11-22

- Make Badge Proof available as an installable browser app for Mac and Windows. After its first complete load, the editor can work offline.
- Add portable design-library backups and controlled updates that wait for an explicit reload. [Browser app release](https://github.com/tzioup-lab/badge-proof/pull/3)

## 0.1.0 - 2026-11-22

- Record the initial standalone composer with local artwork storage, saved framing for each badge size, A4 PDF export, and a print settings check. [Initial repository import](https://github.com/tzioup-lab/badge-proof/commit/d03157e)
