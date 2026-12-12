import json
from pathlib import Path
import tempfile
import unittest

from check_release import PUBLISHED_BASELINE, check_release


class ReleaseCheckTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.site = self.root / "dist"
        self.site.mkdir()
        (self.root / "docs").mkdir()
        self.version = "0.5.0"
        self.build = f"{self.version}-0123456789ab"
        self.prepare(self.version, self.build)

    def prepare(self, version, build):
        (self.root / "package.json").write_text(json.dumps({"version": version}), encoding="utf-8")
        self.write_lock(version)
        (self.root / "CHANGELOG.md").write_text(f"## {version} - 2026-12-12\n\n- Release note.\n", encoding="utf-8")
        (self.site / ".badge-proof-build").write_text(build, encoding="utf-8")

    def write_lock(self, version, package_version=None):
        lock = {"version": version, "packages": {"": {"version": package_version or version}}}
        (self.root / "package-lock.json").write_text(json.dumps(lock), encoding="utf-8")

    def write_review(self, build, **overrides):
        review = {
            "build": build,
            "tour": {"status": "updated", "notes": "Updated the sheet step in French and English."},
            "help": {"status": "reviewed-no-change", "notes": "Confirmed backup guidance still applies."},
            **overrides,
        }
        (self.root / "docs/release-review.json").write_text(json.dumps(review), encoding="utf-8")

    def test_published_baseline_is_accepted_without_review(self):
        self.prepare("0.4.0", PUBLISHED_BASELINE)
        self.assertIn("Previously published", check_release(self.root, self.site))

    def test_unreviewed_build_of_existing_version_is_refused(self):
        self.prepare("0.4.0", "0.4.0-abcdef012345")
        with self.assertRaisesRegex(ValueError, "Record the Tour and Help review"):
            check_release(self.root, self.site)

    def test_first_explicitly_reviewed_release(self):
        self.write_review(self.build)
        self.assertIn(self.build, check_release(self.root, self.site))

    def test_review_for_different_artifact_of_same_version_is_refused(self):
        self.write_review(f"{self.version}-abcdef012345")
        with self.assertRaisesRegex(ValueError, self.build):
            check_release(self.root, self.site)

    def test_review_requires_help_and_tour_outcomes_and_notes(self):
        self.write_review(self.build, help={"status": "pending", "notes": "Review later."})
        with self.assertRaisesRegex(ValueError, r"help\.status"):
            check_release(self.root, self.site)
        self.write_review(self.build, tour={"status": "updated", "notes": " "})
        with self.assertRaisesRegex(ValueError, r"tour\.notes"):
            check_release(self.root, self.site)

    def test_changelog_requires_release_notes_for_this_version(self):
        self.write_review(self.build)
        (self.root / "CHANGELOG.md").write_text(f"## {self.version} - 2026-12-12\n", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Add a dated"):
            check_release(self.root, self.site)

    def test_artifact_version_must_match_repository_version(self):
        (self.site / ".badge-proof-build").write_text(PUBLISHED_BASELINE, encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "Build the site from the current package version"):
            check_release(self.root, self.site)

    def test_lockfile_versions_must_match(self):
        self.write_lock(self.version, package_version="0.4.0")
        with self.assertRaisesRegex(ValueError, "Match package-lock.json"):
            check_release(self.root, self.site)
