# Developer Guide

This guide is for maintainers and contributors to the **platform-js** repository. It covers local setup, branch names,
the commands you can run, and how tests are organised.

> 💡 Using Claude Code on this repo? Recommended personal settings are in [`docs/ClaudeCode.md`](docs/ClaudeCode.md). An
> optional workflow for building changes with agents is in [`docs/AgenticWorkflow.md`](docs/AgenticWorkflow.md).

---

## Local setup

You need Node 22.22.2 or later on 22, or 24.15.0 or later (`engines` in the root `package.json`). The exact version is
pinned in [`.nvmrc`](.nvmrc).

```bash
nvm use && corepack enable
yarn
```

The repo root is a Yarn 4 workspace, built with Turborepo. Packages live in `packages/`; today there is one,
`packages/platform-js/` (`@midnightntwrk/platform-js`). See
[ADR-0001](docs/decisions/0001-turborepo-workspace-with-packages-folder.md).

Then install [pre-commit](https://pre-commit.com/), a tool that runs a fixed set of checks before each commit, and turn
on its git hook in your clone:

```bash
pipx install pre-commit      # or: uv tool install pre-commit
pre-commit install
```

[`.pre-commit-config.yaml`](.pre-commit-config.yaml) lists the hooks, and says why Prettier and ESLint are not among
them. Most hooks install their own tool on first run, but shellcheck and actionlint run in Docker, so Docker must be
running, as for `yarn license:check`. Run the hooks by hand with `pre-commit run --all-files`. For Prettier and ESLint,
run `yarn format` and `yarn lint` ([Commands](#commands)). One hook, `gitleaks-tree`, is in the manual stage, so a
commit never runs it: it scans the whole tree for secrets. CI runs it; run it by hand with
`pre-commit run --hook-stage manual --all-files gitleaks-tree`. CI runs the same hooks
([Continuous integration](#continuous-integration)).

---

## Dependency versions

Root dev tooling versions live in one place: the Yarn [catalog](https://yarnpkg.com/features/catalogs) in
[`.yarnrc.yml`](.yarnrc.yml). The root `package.json` lists each tool in `devDependencies` as `"catalog:"`, and Yarn
reads the version from the catalog.

- **Add or bump a dev tool:** set its version under `catalog:` in `.yarnrc.yml`, write `"catalog:"` in the root
  `devDependencies`, then run `yarn` and commit `yarn.lock`. Don't use `yarn up <tool>` or `yarn add -D <tool>` on a
  root tool: Yarn writes an inline range into the root `package.json`, and the tool leaves the catalog. CI's
  `scripts/check-manifests.sh` fails when a root `devDependencies` value is not `"catalog:"`.
- **A dev tool only one package uses** still goes in the root `devDependencies`, through the catalog. Package scripts
  call it directly when run from the root (turbo); to run it by hand from a package folder, use `yarn run -T <tool>`.
- **No `catalog:` in a published package**, in any dependency field (`dependencies`, `peerDependencies`,
  `devDependencies`): write inline ranges there. npm does not replace `catalog:` when it packs or publishes (Yarn does),
  and this repo packs and publishes with npm. In `dependencies` or `peerDependencies`, a `catalog:` value makes the
  package uninstallable: npm fails with `EUNSUPPORTEDPROTOCOL`. In `devDependencies`, `npm pack` ships it unresolved in
  the published manifest. CI's `scripts/check-manifests.sh` enforces this rule. This lasts while packing and publishing
  use npm (`npm pack` in `yarn package` and the CD dry run, `npm publish` in Changesets 2.x); #84 plans to move
  publishing to Yarn with Changesets 3.x.
- **A script that needs a tool's version** reads it from the catalog, not from the root `package.json` (which says
  `catalog:`). The CD dry run uses `yarn config get 'catalog["<name>"]'`, which prints one entry's range. Use the
  bracket form: the dot form (`catalog.<name>`) prints `undefined`. `yarn config get catalog --json` prints the whole
  catalog as JSON.
- **Keep `effect` in step:** the root `effect` range (in the catalog, needed as the peer of `@effect/vitest`) must equal
  the `effect` range in `packages/platform-js/package.json` `dependencies`. Nothing checks this; bump both together.

To check a pack, run this from the repo root. It must print `no catalog: values`. It fails with an error when the
tarball is missing or its manifest holds a `catalog:` value. The clean removes old tarballs, so exactly one is read.

```bash
yarn clean && yarn package
tar -xOf packages/platform-js/*.tgz package/package.json | node -e '
  const manifest = require("node:fs").readFileSync(0, "utf8");
  if (manifest === "") throw new Error("no package.json read from the tarball");
  if (manifest.includes("catalog:")) throw new Error("the packed package.json holds a catalog: value");
  console.log("no catalog: values");
'
```

### Dependency updates (Renovate)

[Renovate](https://docs.renovatebot.com/) is the one bot that proposes version updates. Its config is
[`renovate.json`](renovate.json) at the repo root.

- **What it updates:** npm dependencies (the catalog in `.yarnrc.yml`, the package's `package.json`, and `yarn.lock`)
  the GitHub Actions in `.github/workflows/`, the pre-commit hooks in `.pre-commit-config.yaml`, and the pre-commit
  version in `.github/requirements-pre-commit.txt`. Each action and hook is pinned to a commit SHA (an exact,
  unchangeable commit) with its version in a trailing comment, and Renovate moves both together. It runs weekly. Its
  Dependency Dashboard, an issue it keeps up to date, lists every pending update. The Dashboard is labelled
  `bot:renovate` and `status:in-progress`, so it stays out of triage. The holds set in `renovate.json` (TypeScript and
  changesets, below) don't show on the Dashboard: check them in `renovate.json`.
- **Its PRs:** branches named `renovate/*`, labelled `bot:renovate`, with Conventional Commit titles. Minor and patch
  updates share one PR, and major updates (a new first version number, which may break things) share another. An update
  that only moves an action or hook to a new commit SHA, with no new version, comes as a PR of its own. `@midnightntwrk`
  libraries get a group of their own; platform-js depends on none yet.
- **platform-js dependencies:** every update that changes `packages/*/package.json` goes in its own "platform-js
  dependencies" PR. It changes what the published package installs, so it needs a changeset, and Renovate never writes
  one: add it by hand ([Versioning & releases](#versioning--releases)) before you merge. `Check for Changeset` skips
  `renovate/*` branches, so CI won't catch a missing one. Other Renovate PRs need no changeset.
- **Catalog versions:** a root dev tool's update changes its entry under `catalog:` in `.yarnrc.yml`, not the root
  `package.json`, which keeps saying `"catalog:"` ([Dependency versions](#dependency-versions)). Every update raises the
  catalog range, even when the old range already allowed the new version (`rangeStrategy: "bump"` for `.yarnrc.yml`), so
  the catalog always shows the version in use.
- **The 7-day hold:** Renovate proposes a new version (major, minor or patch), npm or GitHub Action, only once it is 7
  days old (`minimumReleaseAge`). An update with no release date, such as a new commit SHA for an action, is not held.
  Yarn holds npm versions for 7 days too (`npmMinimalAgeGate: "7d"` in `.yarnrc.yml`) whenever it picks a new version:
  when you add a package or update `yarn.lock`, not when you install from an unchanged `yarn.lock`. Renovate waits as
  long as Yarn does. To take a newer version sooner, wait out the hold; don't lower `npmMinimalAgeGate`. The hold lives
  in three places (two in `renovate.json`, one in `.yarnrc.yml`): change all three together.
- **Security fixes:** Dependabot's security PRs skip Renovate's hold but not Yarn's, so a fix released less than 7 days
  ago may have to wait. For an urgent fix, list the package under `npmPreapprovedPackages` in `.yarnrc.yml` in the fix
  PR, and remove it once the version is 7 days old.
- **The TypeScript hold:** Renovate proposes no `typescript` at 6.1 or later, majors included
  (`allowedVersions: "<6.1.0"`). platform-js stays on TypeScript 6.0 while typescript-eslint supports only `<6.1.0`
  ([ADR-0002](docs/decisions/0002-stay-on-typescript-6.md)).
- **The changesets hold:** no major updates of `changesets/action` or `@changesets/cli`. v2 of the action needs v3 of
  the CLI, so the two move to their next major together: lift the hold for both at once.
- **Dependabot** is the one bot for security updates, switched on in the repo's security settings. It has no
  `.github/dependabot.yml`, so it opens no version-update PRs. Renovate's own security PRs are off
  (`vulnerabilityAlerts` in `renovate.json`), so no fix arrives twice.

---

## Branching Strategy

We use a simple, linear workflow. Branch names are not enforced, but the strongly recommended pattern is:

```
<type>/<ticket>-<short-description>
```

- `<type>` is a [Conventional Commits](https://www.conventionalcommits.org/) type: `feat`, `fix`, `docs`, `style`,
  `refactor`, `perf`, `test`, `build`, `ci`, `chore`.

- `<ticket>` is the issue number, when there is one (omit if there genuinely isn't).

- `<short-description>` is kebab-case.

Examples: `feat/123-network-id-parsing`, `chore/19-agentic-workflow-setup`, `docs/fix-readme-links`.

**Rules**

- Open PRs from these branches → merge into `main` after review and green CI.

- Do **not** bump versions or edit changelogs by hand: add a changeset instead
  ([Versioning & releases](#versioning--releases)).

---

## Commands

Run these from the repo root.

| Command                     | What it does                                                                                                                                                                    |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `yarn dist`                 | Compiles each package's `src/` to `dist/` (Turbo).                                                                                                                              |
| `yarn dist:publish`         | Clean `dist/` build, no source or declaration maps.                                                                                                                             |
| `yarn watch`                | Rebuilds `dist/` on every change (`turbo watch dist`).                                                                                                                          |
| `yarn typecheck`            | Type-checks each package's `src/` and tests.                                                                                                                                    |
| `yarn typecheck:root`       | Type-checks the root and package Vitest configs, `vitest.outputs.ts` and `test/tooling/` (`tsconfig.tooling.json`).                                                             |
| `yarn test`                 | Runs all package tests (Turbo) from `src/`; no build and no type-check first.                                                                                                   |
| `yarn test:unit`            | Type-checks, then runs the unit lane: every test except `*.integration.test.ts`. Fails if it finds no tests.                                                                    |
| `yarn test:integration`     | Type-checks, then runs the integration lane: `*.integration.test.ts` (none yet, so it passes).                                                                                  |
| `yarn test:tooling`         | Runs the repo tooling tests in `test/tooling/` (`vitest.tooling.config.ts`).                                                                                                    |
| `yarn lint`                 | Lints packages and root files; warnings fail.                                                                                                                                   |
| `yarn lint:root`            | Lints the root files alone: `eslint.config.mjs`, the root Vitest configs, `vitest.outputs.ts` and `test/tooling/`.                                                              |
| `yarn format`               | Formats the root files, then each package, with Prettier.                                                                                                                       |
| `yarn format:check`         | Checks the root files, then each package, are formatted; changes nothing.                                                                                                       |
| `yarn format:root`          | Formats the root files only (`packages/` aside).                                                                                                                                |
| `yarn format:check:root`    | Checks the root files only.                                                                                                                                                     |
| `yarn format:file <f>`      | Formats the files you name.                                                                                                                                                     |
| `yarn check-barrel-exports` | Checks the barrels: every `src/effect/` module outside `internal/` (any depth) is in `src/effect/index.ts`, `src/index.ts` re-exports it, and no barrel re-exports `internal/`. |
| `yarn license:check`        | Checks every `.ts`, `.js`, `.mjs`, `.cjs` and `.sh` file has the platform-js licence header (needs Docker; [Licence headers](#licence-headers)).                                |
| `yarn license:fix`          | Adds the header to files that lack it (needs Docker; [Licence headers](#licence-headers)).                                                                                      |
| `yarn verify:check`         | `typecheck`, `typecheck:root`, `format:check`, `lint`, `lint:root` and `check-barrel-exports`.                                                                                  |
| `yarn verify:test`          | The unit lane, plus `test:tooling`.                                                                                                                                             |
| `yarn verify:integration`   | The integration lane.                                                                                                                                                           |
| `yarn verify`               | All three `verify:*` steps above.                                                                                                                                               |
| `yarn changed-files`        | Lists files changed since `HEAD`, untracked ones included, NUL-separated.                                                                                                       |
| `yarn format:changed`       | Formats only those files.                                                                                                                                                       |
| `yarn lint:changed`         | Lints the packages Turbo sees as affected since `main`, plus the root files when they changed.                                                                                  |
| `yarn els:changed`          | Runs the Effect language service diagnostics on changed `packages/**/*.ts` files; warnings fail.                                                                                |
| `yarn verify:changed`       | `format:changed`, `lint:changed`, then `els:changed`.                                                                                                                           |
| `yarn publint`              | Publish build, then `publint --strict`.                                                                                                                                         |
| `yarn package`              | Publish build, then `npm pack` in each package.                                                                                                                                 |
| `yarn clean`                | Removes `dist`, coverage, reports and build info.                                                                                                                               |
| `yarn changeset`            | Adds a changeset (asks which packages and bumps).                                                                                                                               |
| `yarn changeset:check`      | Lists the pending changesets and the bumps they make.                                                                                                                           |

Prettier's settings are in `.prettierrc.json`: midnight-wallet's, plus `jsdocCapitalizeDescription: false`, which keeps
`@category` tags lowercase (`.claude/rules/functional-style.md`). It formats `ts`, `js`, `json`, `yaml`, `yml` and `md`
files. Each script reads its own ignore files:

- `format:root` and `format:check:root` run at the root and pass
  `--ignore-path .gitignore --ignore-path .prettierignore.root`. `.prettierignore.root` also leaves out `packages/`.
- A package's `format` and `format:check` run in the package folder and read that folder's `.prettierignore`, plus
  `.gitignore` (Prettier's default).
- `format:file`, and so `format:changed`, runs at the root and reads the root `.gitignore` and `.prettierignore`.

All of them ignore `*.mjs` files (`scripts/` and `eslint.config.mjs`), which stay hand-formatted, and all of `.claude/`.

`format:changed` and `els:changed` check uncommitted and untracked work against `HEAD`. `lint:changed` uses Turbo's
`--affected`, so it checks the whole branch against `main`. Once you commit, the first two print "nothing to format" or
"nothing to check" and pass. A change to `eslint.config.mjs` or `tsconfig.base.json` marks every package as affected
(Turbo `globalDependencies`).

`els:changed` runs the language service with `--strict`, so warnings fail as well as errors. It uses the shared plugin
config from `tsconfig.base.json` unchanged. `deterministicKeys` is an error everywhere. The editor and `els:changed`
check it; CI does not run the language service. No tag in `src` turns it off today: tag keys follow
[ADR-0007](docs/decisions/0007-deterministic-tag-keys.md).

### Licence headers

Every `.ts`, `.js`, `.mjs`, `.cjs` and `.sh` file starts with the platform-js licence header
(`This file is part of platform-js.`, `Copyright (C) Midnight Foundation`, `SPDX-License-Identifier: Apache-2.0`, then
the Apache-2.0 notice). `.licenserc.yaml` at the root holds the header text and the paths checked and ignored. The
`License Header Check` workflow checks it with [skywalking-eyes](https://github.com/apache/skywalking-eyes) on every
pull request to `main` ([Continuous integration](#continuous-integration)). The header goes after the shebang, in any
file that has one.

`yarn license:check` and `yarn license:fix` run the same release locally, against the same `.licenserc.yaml`: CI builds
the tool from the pinned action source, while the scripts run the published Docker image of that release
(`apache/skywalking-eyes:0.9.0`, pinned by digest), so they need Docker running. Give a new file its header with
`yarn license:fix`, or copy one from a file of the same kind. Two things fix mode does not do:

- **It never replaces a wrong header.** It only adds a header to a file that lacks one, so a file with another header
  (copied code, an old year) ends up with two. The check then passes that file, so CI will not catch the leftover.
  Delete the old block first, then run `yarn license:fix`.
- **It does not know shebangs in JavaScript.** In a `.js` or `.mjs` file that starts with `#!/usr/bin/env node`, it puts
  the header above the shebang, and Node then fails to parse the file. Move the shebang back to line 1. In `.sh` files
  it keeps the shebang first.

In a git worktree, the container cannot reach the main `.git`, so the tool walks the whole folder rather than the git
tree. `.licenserc.yaml` ignores the gitignored working folders (`.scratch/`, `.repos/`, `.agents/`, `.direnv/`,
`.idea/`) for that reason; add any other folder of untracked scripts there before you run the check.

The tool is pinned in three places, all at skywalking-eyes 0.9.0: the action's commit SHA (with a `# v0.9.0` comment) in
`.github/workflows/license-headers.yml`, and the image tag and digest (`apache/skywalking-eyes:0.9.0@sha256:…`) in both
`license:check` and `license:fix` in the root `package.json`. Bump all three together, so CI and the local scripts run
the same release. `test/tooling/license-headers.test.ts` (`yarn test:tooling`) fails when the two scripts name different
images, or when the image tag and the action's version comment differ.

### Known failures today

None today: build, tests, lint, publint and the type-check are clean on `main`, so any failure comes from your change.

### Continuous integration

The `CI` workflow (`.github/workflows/ci.yml`) runs on every pull request, on every merge queue entry (`merge_group`),
on every push to `main`, and by hand (`workflow_dispatch`). Build, General Checks and Unit Tests run side by side, each
after `yarn install --immutable`. Tests waits for all three and passes only when all three succeed:

| Job            | Runs                                                                                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Build          | `yarn dist`, then `yarn publint`                                                                                                                       |
| General Checks | `git diff --exit-code` after the install, `yarn typecheck`, `yarn lint`, `bash scripts/check-source-guards.sh`, then `bash scripts/check-manifests.sh` |
| Unit Tests     | `yarn test`, then the coverage table in the job summary and the `test-reports` artifact (below)                                                        |
| Tests          | waits for the three jobs above; passes only when all succeed                                                                                           |

Unit Tests shows its results in the job summary and on the pull request, so most failures need no raw log:

- Vitest's `github-actions` reporter, which the package config adds only on GitHub Actions, annotates failing tests
  (inline on the pull request's diff when the failing line is in it, otherwise in the check's annotations) and writes
  the test totals to the job summary. A test file that fails to load (a missing import, say) is annotated at the failing
  line. Two failures get no annotation: an unhandled error (an unhandled rejection, say), with or without a stack, and a
  test file that does not compile (a syntax error), which shows only as a failed file in the totals.
- A later step adds a coverage table per package. When the test step failed, it also says so, since a run can fail with
  no failed test in the totals: a test file that failed to load, a coverage threshold, an unhandled error or the step's
  timeout. Where no annotation names the cause, it is in the job log.
- The `test-reports` artifact (kept 14 days) holds the junit and html test reports, also when a test fails, and the
  coverage reports, which Vitest writes only when every test passes. A run stopped by the timeout writes no reports. To
  read the html report, unzip the artifact, run `npx vite preview --outDir <folder>/platform-js/reports/all` and open
  `/test-report.html` at the address it prints.

**`Tests` is the status check for `main` to require** (a repo setting, made by a maintainer): a lint error, a type
error, a failing test or a broken build fails it. Run the same commands locally before you push ([Commands](#commands)).

A second workflow, `Check for Changeset` (`.github/workflows/check-changeset.yml`), runs on every pull request to
`main`. It fails when the PR changes a package but adds no changeset ([Versioning & releases](#versioning--releases)).
It skips release PRs (`changeset-release/*` branches) and Renovate and Dependabot PRs (`renovate/*`, `dependabot/*`). A
Renovate or Dependabot PR that changes a package still needs a changeset, added by hand
([Dependency updates (Renovate)](#dependency-updates-renovate)).

A third, `Publish (dry run)` in the `CD` workflow (`.github/workflows/cd.yml`), runs on every pull request to `main`. It
lints the workflows with actionlint, checks the publish-mode rule, rehearses a stable and a canary publish without
uploading, checks each packed tarball holds `LICENSE` and `NOTICE`, and installs the packed snapshot into an empty
project to import every entry point and type-check it under `node10`, `nodenext` and `bundler`
([Releasing](#releasing)).

A fourth, `License Header Check` (`.github/workflows/license-headers.yml`), runs on every pull request to `main`, on
every merge queue entry (`merge_group`) and on every push to `main`. It fails when a checked file lacks the platform-js
licence header ([Licence headers](#licence-headers)). It is not a required status check.

A fifth, `pre-commit` (`.github/workflows/pre-commit.yml`), runs on every pull request, on every merge queue entry
(`merge_group`), on every push to `main`, and by hand (`workflow_dispatch`). Its one job, also named `pre-commit`, runs
`pre-commit run --all-files --show-diff-on-failure`: every hook in `.pre-commit-config.yaml` outside the manual stage
([Local setup](#local-setup)). A second step runs the manual `gitleaks-tree` hook, which scans the whole checked-out
tree for secrets. The pre-commit version is pinned in `.github/requirements-pre-commit.txt`. A fixer hook that would
change a file fails the job and shows the diff; run `pre-commit run --all-files` locally and commit the result. It is
not yet a required status check.

Every job runs on `ubuntu-26.04`, a pinned GitHub-hosted image, never `ubuntu-latest`: the image changes only when a PR
changes the label. A new workflow pins the same label.

---

## Testing Tiers

**Tests first.** For a new feature or a bug fix, write the test first and run it: see it fail, for the right reason,
before you write the code. Never weaken a failing test to fit the code.

### Package tests

Today the package has **unit tests only**. They are pure: no Docker, network or other outside services.

- Files are named `*.test.ts` and live in a `test/` folder beside the source they cover (for example
  `src/effect/test/Hex.test.ts`, [ADR-0006](docs/decisions/0006-colocate-unit-tests-with-source.md)). The build,
  coverage and the barrel check leave `test/` folders out.
- They use [`@effect/vitest`](https://github.com/Effect-TS/effect/tree/main/packages/vitest) (`it.effect`) and property
  tests from `effect/FastCheck`.
- Tests import the module under test by relative path, for example `../Hex.ts`, so they need no build first.

Run every package test from the repo root:

```bash
yarn test
```

Tests run in two Vitest projects, called lanes: `unit` (every `*.test.ts` except `*.integration.test.ts`) and
`integration` (`*.integration.test.ts`, none yet). Run one lane with `yarn test:unit` or `yarn test:integration`. Both
lane scripts type-check first; `yarn test` does not. `test:unit` fails when it finds no tests; `test:integration` passes
when empty. Each lane writes coverage and reports to its own folder, `coverage/<lane>` and `reports/<lane>` (`all` for
`yarn test`), so `yarn verify`, which runs both lanes side by side, keeps both.

`yarn test` and `yarn test:unit` also fail when coverage drops below the thresholds in
`packages/platform-js/vitest.config.ts` (statements 90, branches 80, functions 90, lines 90). They check every run of
the package's `test` and `test:unit` scripts, even one given a single file, which then fails.
`yarn run -T vitest run <file>` and the integration lane skip them. The thresholds are a floor: raise them as coverage
grows, never lower them to make a change pass.

Run one file from `packages/platform-js/`:

```bash
yarn run -T vitest run src/effect/test/Hex.test.ts
```

### Repo tooling tests

`test/tooling/` at the repo root tests the repo's own tooling, not the package: the root scripts, `turbo.json`, the
Vitest configs and the root ESLint config's JSDoc rules. The tests run the scripts as child processes against temporary
folders and temporary git repos. They have their own config, `vitest.tooling.config.ts`, and run only through
`yarn test:tooling` (part of `yarn verify:test`). `yarn typecheck:root` type-checks them.

---

## Versioning & releases

Versions and changelogs use [Changesets](https://github.com/changesets/changesets) (CLI `2.31.1`, pinned exactly). A
changeset is a small Markdown file in `.changeset/` that names the packages a change releases, the
[semver](https://semver.org/) bump for each, and the line it adds to the changelog. Each package's changelog is its own
`CHANGELOG.md` (`packages/platform-js/CHANGELOG.md`).

### Adding a changeset

Every PR that changes a package carries a changeset, committed with the change. `Check for Changeset` fails the PR
without one ([Continuous integration](#continuous-integration)).

1. Run `yarn changeset` at the repo root, pick the packages and bumps, and write the summary.
2. Commit the new `.changeset/<name>.md` file.
3. Check it with `yarn changeset status --since=origin/main`.

The file looks like this:

```markdown
---
'@midnightntwrk/platform-js': minor
---

Add `NetworkId.fromMoniker`.
```

Pick the bump:

| Bump    | When                                                                                |
| ------- | ----------------------------------------------------------------------------------- |
| `major` | A breaking change to the public API: a removed or renamed export, changed behaviour |
| `minor` | A new feature that keeps the existing API working                                   |
| `patch` | A bug fix, or a dependency update, with no API change                               |

For a breaking change, start the summary with `**BREAKING CHANGE:**` and say how to migrate.

A change that releases nothing (docs, tests, CI, tooling) but touches a package folder still needs a changeset: add an
empty one with `yarn changeset add --empty`. A PR that touches no package needs none.

### Releasing

The `CD` workflow (`.github/workflows/cd.yml`) releases `@midnightntwrk/platform-js` to npm from `main`, modelled on
midnight-wallet's. It publishes to the `@midnightntwrk` scope only, with no alias scope. Never run
`yarn changeset version` or `yarn changeset publish` by hand: the workflow does both. The one exception is the first
canary in the one-time setup below.

A version counts as released when its git tag, `@midnightntwrk/platform-js@<version>`, is on GitHub. On every push to
`main`, the `version` job checks that tag and the pending changesets, and picks one mode:

| Mode     | When                                                               | What happens                                                     |
| -------- | ------------------------------------------------------------------ | ---------------------------------------------------------------- |
| `stable` | The package version in `main` has no release tag yet (on any push) | Publish that version under `latest`, from the commit that set it |
| `canary` | Every version is tagged and a pending changeset bumps the package  | Publish a snapshot under `canary`, never `latest`                |
| `none`   | Every version is tagged and no pending changeset bumps the package | Publish nothing                                                  |

`stable` starts with the push that merges the release PR, and holds until the tag is pushed. A push that lands while
that run waits for approval resolves `stable` again and asks again; approve the newest one. Whichever run is approved,
it publishes from the commit that set the version, not from the later push. `canary` holds on every push while a bumping
changeset is pending, docs-only merges included, so each of them publishes a fresh canary.

The workflow does not wait for `CI` on the same push. Each PR passed the required `Tests` check on its own, but two PRs
that passed alone can still break together, and a canary from that combination publishes with no reviewer.

**The release PR.** While changesets are pending, the job opens or updates one PR, `chore: release`, from the
`changeset-release/main` branch. It bumps the version, writes `CHANGELOG.md` and deletes the consumed changesets. Each
new merge to `main` regenerates it, so it always shows the next release. Closing it unmerged does not stop it: the next
push opens it again.

**Stable release.** Merging the release PR triggers `publish-stable`. It waits for a reviewer to approve the
`npm-publish-stable` environment, then runs `scripts/publish-stable.sh`. It builds and publishes under `latest` from the
commit that set the version, pushes the `@midnightntwrk/platform-js@<version>` git tag and creates the GitHub Release
from the changelog. Each step is skipped when already done, so if a run fails partway (published but not tagged, or
tagged but no Release), re-run the failed `publish-stable` job and it finishes the release.

**Release note.** After a stable release, never an RC or canary, a maintainer drafts its release note, commits it to
`release-notes/` and publishes it as a separate `v<version>` GitHub Release:
[`docs/ReleaseNotes.md`](docs/ReleaseNotes.md).

**Release candidates.** A release candidate (RC) goes through the same release PR and `publish-stable` job, in
Changesets pre-release mode. A PR enters it by committing `.changeset/pre.json`, written by
`yarn changeset pre enter rc`. While that file says `"mode": "pre"`:

- the release PR versions the package as `<next version>-rc.<n>`, for example `4.0.0-rc.0`, and keeps the consumed
  changesets, listing them in `pre.json` so they are not counted again;
- `publish-stable` publishes under the `rc` dist-tag, not `latest`, and creates the GitHub Release as a pre-release;
- each new bumping changeset merged to `main` makes the release PR offer the next RC (`4.0.0-rc.1`), and canaries still
  publish as before (`scripts/publish-canary.sh` leaves pre-release mode in its throwaway checkout).

Install the newest RC with `yarn add @midnightntwrk/platform-js@rc`. To release the stable version, a PR runs
`yarn changeset pre exit` and commits the changed `pre.json`; the next release PR then versions `4.0.0`, writes one
changelog entry from every changeset of the RCs, and deletes them. `latest` stays where it is until that stable release.

**Canary build.** Every push to `main` in `canary` mode publishes a canary at once, with no approval. Its version is the
next release plus a snapshot suffix: `<next version>-canary.<UTC timestamp>-<short sha>`, for example
`4.0.0-canary.20261118164023-12fd0e2`. A canary is a real test of the release path (build, pack, publish, install)
before a stable release, and lets other repos try a change early. Install the newest one with:

```bash
yarn add @midnightntwrk/platform-js@canary
npm view @midnightntwrk/platform-js dist-tags   # which version each tag points at
```

Pin the exact canary version for anything that must not move.

**Dry run on every PR.** The `Publish (dry run)` job runs the same version, build and publish commands as the publish
jobs, with `npm_config_dry_run=true`, so nothing is uploaded. It does not test provenance, the OIDC login or registry
auth. In order, it:

- lints the workflows with actionlint, and checks the publish-mode rule (`scripts/resolve-publish-mode.sh`) against
  every case;
- checks each package's `repository.url` matches this repository (npm rejects provenance otherwise);
- writes a throwaway `patch` changeset for every package, so there is always a release to rehearse;
- rehearses a stable release: applies that changeset in a separate worktree, commits it locally, and dry-runs
  `scripts/publish-stable.sh`, which builds from that commit and stops before the upload, the tag push and the Release;
- rehearses a canary: dry-runs `scripts/publish-canary.sh` with the same changeset, and checks that each version is a
  `-canary.` snapshot, published under the `canary` tag, and not on npm;
- packs each package, installs the tarballs into an empty project, imports `.`, `./effect` and every
  `./effect/<module>`, and checks that `./effect/internal/*` is not exported;
- type-checks those imports against the installed `.d.ts` files (`--strict`, `skipLibCheck` off) under `node10`,
  `nodenext` and `bundler`, and checks that `./effect/internal/*` does not resolve under any of them.

The tarballs live only on the runner. Run the canary rehearsal locally in a throwaway clone, because the script rewrites
versions and deletes changesets. The clone takes your committed `HEAD`, not uncommitted changes, and the script refuses
to run without a pending changeset that bumps a package, so add one:

```bash
git clone . /tmp/platform-js-dry-run && cd /tmp/platform-js-dry-run
nvm use && corepack enable
yarn install --immutable
printf -- "---\n'@midnightntwrk/platform-js': patch\n---\n\nDry-run snapshot.\n" > .changeset/zzz-dry-run.md
npm_config_dry_run=true scripts/publish-canary.sh
(cd packages/platform-js && npm pack)   # the .tgz lands in packages/platform-js/
```

Both publish jobs use npm Trusted Publishing (OIDC: GitHub proves the job's identity to npm, so no npm token is stored)
and publish with provenance. The dry run cannot test that login or the upload; the first canary from `main` is what
proves them, before any stable release.

A maintainer sets up, once, in this order, and finishes every step before the CD workflow merges. Its merge is itself a
push to `main`: it publishes a canary at once if a bumping changeset is pending, and GitHub creates any missing
environment unprotected.

1. The GitHub environments: `npm-publish-stable` with required reviewers, `npm-publish-canary` with none. On both, limit
   deployment branches to `main`: npm's Trusted Publisher does not check the branch, so without that rule a job on any
   branch could use `npm-publish-canary` to publish.
2. The baseline tag. Version 3.0.0 was released under the old `@midnight-ntwrk` scope; tag it as released under the new
   name, so the workflow never publishes the scope-rename code as 3.0.0:

   ```bash
   SHA=$(git log -1 --format=%H --grep='rename the package scope' origin/main)
   git tag -s -m '@midnightntwrk/platform-js@3.0.0' '@midnightntwrk/platform-js@3.0.0' "$SHA"
   git push origin 'refs/tags/@midnightntwrk/platform-js@3.0.0'
   ```

3. The package on npmjs. npm only lets you add a Trusted Publisher to a package that already exists, so the first
   version is published by hand, the one time `changeset publish` runs outside the workflow. Log in first with
   `npm login` (a maintainer's account with publish rights on `@midnightntwrk`). Then run the local rehearsal above, in
   a clone of the branch that adds the CD workflow (its scripts are not on `main` yet), without
   `npm_config_dry_run=true`: it publishes a canary under `canary`. npm points `latest` at a package's first version
   whatever the tag, so `latest` shows this canary until the first stable release moves it. The first version of
   `@midnightntwrk/platform-js` went out another way: the canary job published it once with a temporary org npm token
   (#75), removed again once the Trusted Publishers were set up (#76).
4. Two Trusted Publishers on the package, one per environment: repository `midnightntwrk/platform-js`, workflow
   `cd.yml`, environment `npm-publish-stable` or `npm-publish-canary`. npm expires a new Trusted Publisher that has not
   published within 2 days, so merge the CD workflow soon after, and check that the canary from its merge publishes.
