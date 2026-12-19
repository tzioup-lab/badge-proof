# Badge Proof feedback

The public GitHub Pages app sends text, category, language and build ID to the feedback Worker. Reports appear as public GitHub issues with the `in-app feedback` label. The preview runs Badge Proof on the Worker’s origin at the checked PR commit, with its own browser library.

## Service setup

1. Deploy this directory with Wrangler. The Worker uses a SQLite Durable Object to keep browser retries from creating duplicate issues.
2. Set `FEEDBACK_ACCESS_KEY` as a Worker secret. Use 32 random bytes, encoded as hex. The repository operator enters this key once in **Feedback** on each browser profile and keeps it in their password manager.
3. Set `GITHUB_FEEDBACK_TOKEN` to a fine-grained GitHub token owned by the configured operator. Give it access only to `tzioup-lab/badge-proof`, with Issues read/write, Pull requests read and Actions read. Create the `in-app feedback` label in that repository.
4. Set `GITHUB_RELEASE_TOKEN` to a separate fine-grained token for the same repository with Contents read/write. This enables approval. The Worker checks the issue, PR, exact head, successful PR checks and current main ancestry before calling GitHub’s squash merge API.
5. The public Worker origin is recorded in `build_site.py` so local and Pages builds use the same release ID. Update it and the release review if the Worker moves.
6. Connect the repository to Codex for Cloud tasks. Install the official Claude GitHub App on this repository for Claude issue requests.

Do not put the authentication values in the repository or CLI logs. Rotate the GitHub tokens in the Worker when they expire. Rotating the feedback access key requires reconnecting each browser.

## Agent pickup

Choose **Prepare for Codex** to file a report with a handoff comment. In ChatGPT, start a Codex Cloud task with the GitHub issue link and ask it to follow the handoff. Codex acknowledges or asks for clarification on the issue. When Codex needs a decision, reply in Badge Proof and resume the same Cloud task with the issue link. The relay accepts a Codex reply from the repository operator when it starts with `<!-- badge-proof:codex-reply -->`, as specified in the handoff. [Codex Cloud](https://learn.chatgpt.com/docs/cloud) · [Codex pull request triggers](https://learn.chatgpt.com/docs/third-party/github)

For **Ask Claude**, a repository admin with the Claude subscription runs `claude setup-token` in a private terminal, authorizes the subscription in the browser, and saves the token directly as the repository Actions secret `CLAUDE_CODE_OAUTH_TOKEN`. Use the same repository operator for the Worker’s GitHub feedback token and manual test comments. When the approved release puts the workflow on `main`, post a fresh `@claude` request on an open synthetic issue and check both the Actions run and the issue response. GitHub only starts `issue_comment` workflows that exist on the default branch. [Claude subscription setup](https://code.claude.com/docs/en/github-actions.md#manual-setup) · [GitHub issue comment event](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#issue_comment)

The Claude job requires `tzioup` to be both the original actor and the user who starts or reruns it. Public comments can appear as skipped workflow runs. [GitHub actor contexts](https://docs.github.com/en/actions/reference/workflows-and-actions/contexts#github-context)

Deploy the Worker code from the approved release so Badge Proof receives the matching handoff and acknowledgement statuses. Review the checked preview and approve the release as the maintainer.

## Local verification

Run `node --test tests/feedback-relay.mjs`, `node tests/feedback-browser.cjs` and the normal release checks. The browser test uses fixture credentials and statuses. To smoke-test the live integration, submit a synthetic report, hand it to the agent, verify its issue and acknowledgement, then check an eligible PR preview before exercising approval.
