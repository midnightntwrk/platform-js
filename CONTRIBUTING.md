# Contributing

We welcome your contributions to the Midnight network! By contributing, you'll play a vital role in shaping the future
of a blockchain focused on data privacy.

## Developer Certificate of Origin (DCO)

All contributions must include a sign-off in every commit message, certifying that you have the right to submit the code
under the project license. This is done by adding a `Signed-off-by` trailer using `git commit -s`:

```
git commit -s -m "feat: your commit message"
```

This produces a commit message like:

```
feat: your commit message

Signed-off-by: Your Name <your@email.com>
```

By signing off, you agree to the [Developer Certificate of Origin (version 1.1)](https://developercertificate.org/).

If you have forgotten to sign off past commits in a PR, you can amend them:

```bash
# Amend the last commit
git commit --amend -s --no-edit

# Or rebase to sign off multiple commits (replace N with the number of commits)
git rebase --signoff HEAD~N
```

A DCO GitHub App runs on every pull request and will block merges until all commits are signed off.

### Automating sign-off

To avoid having to remember `-s` on every commit, install a `prepare-commit-msg` hook in your clone of this repo that
appends the sign-off automatically:

```bash
cat > .git/hooks/prepare-commit-msg <<'EOF'
#!/bin/sh
NAME=$(git config user.name)
EMAIL=$(git config user.email)
grep -qs "^Signed-off-by: " "$1" || printf "\nSigned-off-by: %s <%s>\n" "$NAME" "$EMAIL" >> "$1"
EOF
chmod +x .git/hooks/prepare-commit-msg
```

After installing the hook, every `git commit` in this repo will include a `Signed-off-by` trailer automatically. Make
sure your `user.name` and `user.email` are set correctly, since the hook certifies the DCO on your behalf for every
commit.

## Getting Started

- **Review Existing Contributions and Issues:** Before submitting, please check if a similar issue or feature request
  already exists by searching our issue tracker.
- **Understand the Project:** Familiarize yourself with Midnight's architecture, technology, and coding standards. You
  can find relevant information in our litepaper.
- **Set up Your Development Environment:** Ensure you have the necessary tools and dependencies installed. See our
  developer [documentation](https://docs.midnight.network/) for detailed instructions.
- **Read the Repository Guides:**
  - [`DEV_GUIDE.md`](DEV_GUIDE.md): local setup (including `pre-commit install`), branch names, commands and tests.
  - [`docs/CodingConventions.md`](docs/CodingConventions.md): how we write code here.
  - [`docs/ClaudeCode.md`](docs/ClaudeCode.md): recommended settings if you use Claude Code.
  - [`docs/AgenticWorkflow.md`](docs/AgenticWorkflow.md): an optional issue-to-PR workflow if you work with agents.

## Submitting Issues

Use one of the [templates] to submit an issue to the Project Board. The Midnight team or a community member will address
it if it's relevant. Ensure the title is a clear summary of the requirement and provides enough context.

**Issue Types:**

- **Bug Report:** Provide detailed information about the issue, including steps to reproduce it, expected behavior, and
  actual behavior, screenshots, or any other relevant information.
- **Feature Request:** Clearly describe your feature, its benefits, and most importantly, the expected outcome. This
  helps us analyze the proposed solution and develop alternatives.
- **Task:** Describe a unit of work that isn't a bug or a new feature. Summarise what needs to be done and list
  concrete, verifiable acceptance criteria.
- **Documentation Improvement:** Clearly describe the improvement requested for existing content and/or raise missing
  areas of documentation and provide details for what should be included.

## Code Contribution Process

- **Pull Requests:** Code contributions are submitted via Pull Requests.
- **Fork the Repository:** Create your own fork of the Midnight repository.
- **Create a Branch:** Make your changes in a separate branch. The recommended name is
  `<type>/<ticket>-<short-description>` (e.g. `feat/123-network-id-parsing`). See
  [Branching Strategy](DEV_GUIDE.md#branching-strategy) in `DEV_GUIDE.md`.
- **Follow Coding Standards:** Adhere to the conventions in [`docs/CodingConventions.md`](docs/CodingConventions.md).
- **Write Tests:** Include unit tests to cover your changes. See [Testing Tiers](DEV_GUIDE.md#testing-tiers) in
  `DEV_GUIDE.md`.
- **Commit Messages:** Follow [Conventional Commits](https://www.conventionalcommits.org/):
  `<type>(<scope>): <description>` (e.g. `feat(hex): add a prefix check`). Use the imperative mood, lower case and no
  trailing period. Mark a breaking change with `!` after the type or scope (e.g. `feat(hex)!: ...`). Sign off every
  commit (see [Developer Certificate of Origin](#developer-certificate-of-origin-dco)).
- **AI Assistance:** If an AI tool helped with a commit, add the trailer `Assisted-by: AI <noreply@ai-assistant>` to its
  message. Never list an AI as `Co-Authored-By`. On pull requests, a bot adds the `bot:ai-assisted` label when it finds
  an AI-tooling signature in the PR (`.github/workflows/ai-assisted-label.yml`). On issues, say in the description that
  the work is AI-assisted, and a maintainer will add the label.
- **Add a Changeset:** If your change touches a package, run `yarn changeset` at the repo root and commit the file it
  writes to `.changeset/`. It records the version bump and the changelog line; the `Check for Changeset` CI job fails a
  PR that changes a package without one. Don't bump versions or edit `CHANGELOG.md` by hand. See
  [Versioning & releases](DEV_GUIDE.md#versioning--releases) in `DEV_GUIDE.md`.
- **Submit Pull Request:** Submit your pull request to the appropriate branch in the main repository. Use the pull
  request template and fill in every section.
- **Issue References:** Reference issues with a plain `#123`. Never use a closing keyword (`Closes`, `Fixes`,
  `Resolves`): maintainers close issues by hand after QA.
- **Please do not `--force` pushes** - doing so means that reviewers will have to re-review all commits in the PR rather
  than commits since last review.
- **Code Review:** All pull requests undergo code review by project maintainers. Be prepared to address feedback from
  reviewers.

## Requirements for Acceptable Contributions:

- **Coding Standards:** Code must adhere to the conventions in [`docs/CodingConventions.md`](docs/CodingConventions.md).
- **Testing:** New functionality must include corresponding unit tests (see
  [Testing Tiers](DEV_GUIDE.md#testing-tiers)).
- **Documentation:** Code changes should be accompanied by proposed relevant documentation updates.
- **License:** All contributions must be compatible with the project's licence. Every `.ts`, `.js`, `.mjs`, `.cjs` and
  `.sh` file must start with this licence header (`#` comments in shell scripts), after the shebang, in any file that
  has one. The `License Header Check` workflow checks it, and `yarn license:fix` adds it
  ([`DEV_GUIDE.md` → Licence headers](DEV_GUIDE.md#licence-headers)):

```ts
/*
 * This file is part of platform-js.
 * Copyright (C) Midnight Foundation
 * SPDX-License-Identifier: Apache-2.0
 * Licensed under the Apache License, Version 2.0 (the "License");
 * You may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 * http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */
```

Files the check does not cover (JSON, YAML, Markdown) carry no header; the top-level LICENSE covers them.

## Support and Communication:

Ask anything about Midnight! We're here to help. Connect with us on
[Discord](https://discord.com/invite/midnightnetwork), [Telegram](https://t.me/Midnight_Network_Official), and
[X](https://x.com/MidnightNtwrk) and Join the Community to stay updated and engage with other Midnight enthusiasts.

We appreciate your contributions!
