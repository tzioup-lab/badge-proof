# Badge Proof feedback

The public GitHub Pages app sends text, category, language and build ID to the feedback Worker. Reports appear as public GitHub issues with the `in-app feedback` label. The preview runs Badge Proof on the Worker’s origin at the checked PR commit, with its own browser library.

## Service setup

1. Deploy this directory with Wrangler. The Worker uses a SQLite Durable Object to keep browser retries from creating duplicate issues.
2. Set `FEEDBACK_ACCESS_KEY` as a Worker secret. Use 32 random bytes, encoded as hex. The author enters this key once in **Feedback** on each browser profile. Store the operator copy in the login Keychain.
3. Set `GITHUB_FEEDBACK_TOKEN` to a fine-grained GitHub token owned by the configured operator. Give it access only to `tzioup-lab/badge-proof`, with Issues read/write, Pull requests read and Actions read. Create the `in-app feedback` label in that repository.
4. Set `GITHUB_RELEASE_TOKEN` to a separate fine-grained token for the same repository with Contents read/write. This enables approval. The Worker checks the issue, PR, exact head, successful PR checks and current main ancestry before calling GitHub’s squash merge API.
5. Set the GitHub Actions variable `FEEDBACK_RELAY_URL` to the Worker’s HTTPS origin. Use the same variable to build locally for the release review. Rebuild and record the resulting build ID before publishing.
6. Verify Codex’s existing GitHub connector can acknowledge an issue request. For Claude, install the official Claude GitHub App on this repository and set `CLAUDE_CODE_OAUTH_TOKEN` as an Actions secret using Anthropic’s `claude setup-token`. The Claude workflow accepts requests authored by the repository operator.

Do not put the authentication values in the repository or CLI logs. Rotate the GitHub tokens in the Worker when they expire. Rotating the feedback access key requires reconnecting each browser.

## Local verification

Run `node --test tests/feedback-relay.mjs`, `node tests/feedback-browser.cjs` and the normal release checks. The browser test uses fixture credentials and statuses. To smoke-test the live integration, submit a synthetic report, verify its issue and an agent acknowledgement, then check an eligible PR preview before exercising approval.
