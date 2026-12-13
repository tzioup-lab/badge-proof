"""Check that the Pages artifact has an explicit guide review and release notes."""

import argparse
import json
from pathlib import Path
import re


PUBLISHED_BASELINE = "0.4.0-eeb7f74c5cdc"
REVIEW_STATUSES = ("updated", "reviewed-no-change")


def read_object(path):
    value = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(value, dict):
        raise ValueError(f"{path.name} must contain a JSON object.")
    return value


def check_changelog(path, version):
    text = path.read_text(encoding="utf-8")
    for section in re.split(r"^## ", text, flags=re.MULTILINE)[1:]:
        heading, _, body = section.partition("\n")
        if re.fullmatch(rf"{re.escape(version)} - \d{{4}}-\d{{2}}-\d{{2}}", heading):
            if any(line.startswith("- ") and line[2:].strip() for line in body.splitlines()):
                return
    raise ValueError(f"Add a dated {version} section and a release note to {path.name}.")


def check_release(root, site):
    version = read_object(root / "package.json").get("version")
    if not isinstance(version, str) or not version:
        raise ValueError("Set the release version in package.json.")
    lock = read_object(root / "package-lock.json")
    packages = lock.get("packages")
    root_package = packages.get("") if isinstance(packages, dict) else None
    if lock.get("version") != version or not isinstance(root_package, dict) or root_package.get("version") != version:
        raise ValueError("Match package-lock.json's two root versions to package.json.")

    build = (site / ".badge-proof-build").read_text(encoding="utf-8").strip()
    if not re.fullmatch(rf"{re.escape(version)}-[0-9a-f]{{12}}", build):
        raise ValueError("Build the site from the current package version before checking its release.")
    check_changelog(root / "CHANGELOG.md", version)

    review_path = root / "docs/release-review.json"
    if build == PUBLISHED_BASELINE and not review_path.exists():
        return f"Previously published baseline {build}."
    if not review_path.is_file():
        raise ValueError(f"Record the Tour and Help review for {build} in docs/release-review.json.")
    review = read_object(review_path)
    if review.get("build") != build:
        raise ValueError(f"docs/release-review.json must record the Tour and Help review for {build}.")

    for section in ("tour", "help"):
        item = review.get(section)
        if not isinstance(item, dict) or item.get("status") not in REVIEW_STATUSES:
            raise ValueError(f"Set {section}.status to updated or reviewed-no-change in docs/release-review.json.")
        notes = item.get("notes")
        if not isinstance(notes, str) or not notes.strip():
            raise ValueError(f"Record what was checked or updated in {section}.notes in docs/release-review.json.")
    return f"Release review and changelog verified for {build}."


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path, help="directory produced by build_site.py")
    args = parser.parse_args()
    try:
        print(check_release(Path(__file__).resolve().parent, args.site))
    except (OSError, ValueError) as error:
        parser.exit(1, f"Release check failed. {error}\n")
