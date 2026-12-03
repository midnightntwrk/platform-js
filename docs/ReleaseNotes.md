# Release notes

How to write the release note for a platform-js release, keep a copy in [`release-notes/`](../release-notes/), and
publish it as its own GitHub Release.

The changelog (`packages/platform-js/CHANGELOG.md`) lists what changed. The release note is written for consumers on the
Midnight component template: what the release is, who it affects, what breaks, how to migrate, and what is known to be
wrong. It is drafted by an AI agent skill and reviewed by a maintainer.

## When to write one

Only for a **stable release**: a version published by the `CD` workflow's `publish-stable` job under the npm `latest`
dist-tag, with a GitHub Release that is not marked as a pre-release ([`DEV_GUIDE.md`](../DEV_GUIDE.md) → Releasing).

No release note for:

- a release candidate (`4.0.0-rc.0`, dist-tag `rc`) or any other pre-release;
- a canary (`-canary.` versions, dist-tag `canary`);
- a version that is not on npm yet. Wait until the `publish-stable` job has finished: the tag
  `@midnightntwrk/platform-js@<version>` exists and the GitHub Release is there.

Check before you start:

```bash
npm view @midnightntwrk/platform-js dist-tags      # latest must be the version
gh release view '@midnightntwrk/platform-js@<version>' --json isPrerelease --jq .isPrerelease   # must be false
```

## The tool

The note is drafted by the `component-rn-draft` skill, in the `release-notes` Claude Code plugin from Shielded's
internal `shieldedtech/agent-rules` repository. Only Shielded maintainers have access; contributors outside Shielded
never need it. Its own guides are `plugins/release-notes/docs/adoption.md` (install) and
`plugins/release-notes/skills/component-rn-draft/USAGE.md` (each release) in that repository.

The skill only drafts. It writes to `.rn-drafts/` (ignored by git) and never pushes, publishes or edits the repository.
You review the draft, answer its questions, and publish.

### One-time setup

1. Install the plugin in Claude Code:

   ```text
   /plugin marketplace add shieldedtech/agent-rules
   /plugin install release-notes@shieldedtech
   ```

2. Check that `gh auth status` passes, and that Node.js 18 or later, npm and curl are installed.
3. Ask Claude to run the skill's `doctor` check from the repo root. It fails if git does not ignore `.rn-drafts/`; this
   repository's `.gitignore` already does.

### platform-js in the skill's manifest

The skill reads each component's facts (repository, tag prefix, changelog path, npm package) from its
`components-manifest.yaml`, beside its `SKILL.md` in the installed plugin. Until platform-js is added there, copy that
file to `.rn-drafts/components-manifest.yaml` (ignored by git), append this entry, and tell Claude to pass
`--manifest .rn-drafts/components-manifest.yaml` to `gather`, `known-issues` and `render`:

```yaml
platform-js:
  class: library/SDK
  adapter: changesets
  repo: midnightntwrk/platform-js
  subdir: packages/platform-js
  npm: '@midnightntwrk/platform-js'
  distribution: npm
  changelog: packages/platform-js/CHANGELOG.md
  tag_prefix: '@midnightntwrk/platform-js@'
  rn_location: release-notes/
  release_lines: '4.0.x stable (latest)'
  notes:
    'single-package changesets monorepo; pre-4.0 history published as @midnight-ntwrk/platform-js from midnight-sdk'
```

Indent the entry two spaces under `components:`. `rn_location: release-notes/` makes the skill write every PR reference
as a full link, which works both in the GitHub Release and in the committed file; a bare `#N` links only in the Release.

## Drafting the note

From the main checkout, on an up-to-date `main`, ask Claude:

```text
draft the RN for platform-js <version>
```

Claude then runs the skill's steps:

1. `doctor`, then fetches the live release-note template and records its revision.
2. `gather`: reads the CHANGELOG entry at the tag, the GitHub Release, the commits and PRs since the previous stable
   release, and the npm metadata. Every claim in the draft is tied to one of these sources.
3. `known-issues`: lists the open issues as candidates for the Known issues section.
4. Writes `draft.md`, `provenance.md` (where each fact came from) and `gaps.md` (what it could not source) in
   `.rn-drafts/platform-js-<version>/`, and lints the draft.
5. **Interview.** Anything the sources cannot prove is a `TODO` that Claude asks you about. For platform-js that is
   usually the Environment line (Preview, Preprod, Mainnet) and which open bugs belong under Known issues. Only your
   answers fill them; "I don't know" leaves the `TODO`, and the note stays not ready.
6. `render`: writes `publish.md`, the release body, with the source citations stripped.
7. `lint --final`: the last line must read `verdict: READY TO PUBLISH`. Anything else lists what is still open.

Read `gaps.md` before you publish: it is the list of things the skill could not check. To change the wording, ask Claude
to edit `draft.md` and render again; never edit `publish.md` by hand.

**Test evidence.** The note has a Test evidence line, and it holds one value only: a link,
`Internal: <system>, run <id>` or `Pending`. Lint flags anything else, such as a sentence. Until QA gives a link to the
run they accepted, it says `Pending`, and the note is still publishable. QA's link goes in later as a follow-up edit
(see [Updating a published note](#updating-a-published-note)).

QA does not run a release with no new features, such as a migration or a maintenance release. For one of those, use the
`CI` workflow run on the release commit instead. Find the run with
`gh run list --commit "$(git rev-parse '@midnightntwrk/platform-js@<version>^{commit}')" --workflow CI`. The line has no
room for the reason, so say it in the High-level summary, as the 4.0.0 note does ("a migration release with no new
features, so QA did not run it; its test evidence is the CI run on the release commit"), and record it in
`provenance.md`.

## Saving and publishing the note

The committed copy in `release-notes/` is the record. The note is published from it as its own GitHub Release, so the
two match.

Each stable version then has two GitHub Releases, as in midnight-wallet:

| Release                                         | Tag                                    | Written by            | Holds                       |
| ----------------------------------------------- | -------------------------------------- | --------------------- | --------------------------- |
| `@midnightntwrk/platform-js@<version>`          | `@midnightntwrk/platform-js@<version>` | the `CD` workflow     | the package changelog entry |
| `Midnight platform-js <version> (full release)` | `v<version>`                           | a maintainer, by hand | the release note            |

Never edit the package Release: the `CD` workflow owns it, and the skill reads it as a source for the next note. The `v`
tag points at the same commit as the package tag. The workflow only looks up `@midnightntwrk/platform-js@<version>`
tags, so the `v` tag does not change what it publishes.

1. Open a `[Docs]` issue for the note (documentation template), then make a worktree for it, with a `docs` branch named
   after the issue, for example `docs/<issue>-release-note-<version>`.
2. Copy the rendered note to `release-notes/v<version>.md`:

   ```bash
   cp .rn-drafts/platform-js-<version>/publish.md <worktree>/release-notes/v<version>.md
   ```

3. Format it with `yarn format:file release-notes/v<version>.md`. Prettier rewraps long lines; the rendered page does
   not change.
4. Commit it as `docs(release-notes): add the platform-js <version> release note` and open a PR that refers to the issue
   (`Refs #<issue>`). The PR touches no package folder, so it needs no changeset.
5. After the PR merges, publish the committed file as the full-release GitHub Release, tagged `v<version>` on the
   package tag's commit. The first line tells readers which Release is which:

   ```bash
   git pull
   version=<version>
   sha="$(git rev-parse "@midnightntwrk/platform-js@${version}^{commit}")"
   {
     printf '> **Full release of platform-js %s.** The `@midnightntwrk/platform-js@%s` release on this page is the package changelog.\n\n' "$version" "$version"
     cat "release-notes/v${version}.md"
   } > "/tmp/platform-js-${version}-release.md"
   gh release create "v${version}" --repo midnightntwrk/platform-js --target "$sha" \
     --title "Midnight platform-js ${version} (full release)" \
     --notes-file "/tmp/platform-js-${version}-release.md" --latest=false
   ```

   `--latest=false` keeps the package Release marked Latest, as midnight-wallet does. Creating a tag and a Release
   publishes them: only a maintainer runs this.

6. Check the new Release page, then close the issue with a comment naming the PR and the Release. The PR only refers to
   the issue, so merging it does not close it.

Never commit or publish `draft.md`, `provenance.md`, `gaps.md` or `sources.*`: they hold working notes and source
citations.

## Updating a published note

For the Test evidence link, or a fact that has changed since publication: ask Claude to update the draft in
`.rn-drafts/platform-js-<version>/`, render and lint it again, then repeat steps 2 to 4 above with a commit such as
`docs(release-notes): add the QA evidence to the platform-js <version> release note`. After it merges, update the full
release's body (step 5's file, with `gh release edit "v<version>" --notes-file …` in place of `gh release create`). Keep
the drafts folder until the note is final; if it is gone, ask Claude to "bring the RN for platform-js <version> up to
the current template", which starts from the published body.

## Prompts

| You want to                          | Ask Claude                                                           |
| ------------------------------------ | -------------------------------------------------------------------- |
| Draft a note after a stable release  | `draft the RN for platform-js <version>`                             |
| See what sources exist, no draft     | `what sources exist for platform-js <version>`                       |
| Save the note in the repo            | `save the platform-js <version> release note to release-notes/`      |
| Publish the committed note           | `publish release-notes/v<version>.md as the v<version> full release` |
| Bring an old note up to the template | `bring the RN for platform-js <version> up to the current template`  |
