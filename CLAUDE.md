# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

platform-js (`@midnightntwrk/platform-js`) provides core abstractions, utilities and types for building services and
libraries that work with the Midnight blockchain: hex and Bech32m values, network IDs, contract addresses, keys, integer
ranges and configuration, written in TypeScript with [Effect](https://effect.website/).

## Documentation Map

| Topic                                               | Where                                                                                                         |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Contribution workflow                               | [`CONTRIBUTING.md`](CONTRIBUTING.md)                                                                          |
| Setup, branching, commands, testing tiers           | [`DEV_GUIDE.md`](DEV_GUIDE.md)                                                                                |
| Optional agentic workflow (flow charts)             | [`docs/AgenticWorkflow.md`](docs/AgenticWorkflow.md)                                                          |
| Functional programming conventions (full, examples) | [`docs/CodingConventions.md`](docs/CodingConventions.md)                                                      |
| Claude Code setup (settings, permissions, plugins)  | [`docs/ClaudeCode.md`](docs/ClaudeCode.md)                                                                    |
| Release notes (when, drafting, saving, publishing)  | [`docs/ReleaseNotes.md`](docs/ReleaseNotes.md), copies in [`release-notes/`](release-notes/)                  |
| Architectural decisions                             | [`docs/decisions/`](docs/decisions/) (MADR ADRs)                                                              |
| Agent skill configuration                           | [`docs/agents/`](docs/agents/) (see Agent skills below)                                                       |
| Hard rules for agents (load automatically)          | [`.claude/rules/`](.claude/rules/): `functional-style.md`, `testing.md`, `claude-config.md`, `code-review.md` |

Each rule loads when matching files are touched: `functional-style.md` for source under `packages/platform-js/src`,
`testing.md` for tests and vitest config, `claude-config.md` for `.claude/**`. `code-review.md` is always loaded: it
governs how review findings become fixes.

## Workflow

This repo's agentic flow (optional for contributors) is in `docs/AgenticWorkflow.md`. When you run Matt Pocock's skills
here, follow it; it replaces the skills' default flow:

- Ready issue → `/implement #N`. Issue with open questions → `/grill-with-docs`, write the outcome into the issue
  **body** (never comments), `/clear`, `/implement #N`. Idea with no issue → `/grill-with-docs`, then `/to-tickets` in
  the same session for exactly **one** ticket, `/clear`, `/implement #N`.
- After a grill, commit `GLOSSARY.md` and any new ADRs on the change's branch before `/clear`.
- Never `/to-spec` or `/implement-spec`. `/to-tickets` must not apply `ready-for-agent`.
- Issue bodies use plain `-` bullets, never `- [ ]` checkboxes, whatever a skill's template says
  (`docs/agents/issue-tracker.md`).
- Inside `/implement`, `code-review` means `/mattpocock-skills:code-review`, and Matt's `tdd` runs inside our
  `test-first` loop, gate included.

## Git & GitHub Conventions

- **Never commit or push directly to `main`**: always work on a branch named `<type>/<ticket>-<short-description>`
  (`DEV_GUIDE.md` → Branching Strategy). The one exception: a Path C branch (`docs/AgenticWorkflow.md`), made before its
  issue exists, is `<type>/<short-description>` and keeps that name to the end.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/): `<type>(<scope>): <description>`,
  imperative mood, lower-case, no trailing period. Breaking changes: `!` after type/scope and/or a `BREAKING CHANGE:`
  footer.
- Commits are signed off (`git commit -s`, for the DCO). AI-assisted commits also carry the trailer
  `Assisted-by: AI <noreply@ai-assistant>`, never an AI `Co-Authored-By`.
- **Never commit, push, or create/edit PRs, issues, or comments unattended**: show the user the diff and the exact
  message/content first, and wait for explicit approval. For an issue or PR body edit, show the old and new body as a
  diff.
- Issues and PRs use the `.github/` templates, every section filled, and AI-assisted ones carry `bot:ai-assisted`. Link
  issues with plain references (`#123`), **never** closing keywords (`Closes`/`Fixes`/`Resolves`); issues are closed by
  hand after QA.
- Labels are IaC-managed: never create one.

## Build Commands

This section is the one agent-facing source for the commands; other agent files point here. Run the scripts in the block
below from the repo root, where turbo runs the package scripts in each package (the Yarn workspace and Turborepo root,
ADR-0001). Run one test file from the package folder with `yarn run -T vitest`.

```bash
nvm use && corepack enable   # at the repo root
yarn                         # install dependencies
yarn dist                    # compile each package's src/ to dist/ (turbo)
yarn dist:publish            # clean dist/ build without source or declaration maps
yarn watch                   # rebuild dist/ on every change (turbo watch dist)
yarn typecheck               # type-check each package's src and tests
yarn typecheck:root          # type-check the Vitest configs and test/tooling/
yarn test                    # full test suite (turbo), straight from src/, no build or type-check
yarn test:unit               # unit lane: src/**/test/**/*.test.ts, not *.integration.test.ts; type-checks first; fails if none
yarn test:integration        # integration lane: src/**/test/**/*.integration.test.ts; type-checks first (none yet; passes)
yarn lint                    # eslint in each package, plus lint:root
yarn lint:root               # eslint on the root eslint.config.mjs, vitest*.ts configs and test/tooling/
yarn format                  # format:root first, then prettier --write in each package
yarn format:check            # format:check:root first, then prettier --check in each package
yarn format:root             # prettier --write on root files only (.prettierignore.root leaves out packages/)
yarn format:check:root       # prettier --check on root files only
yarn format:file <files>     # prettier --write on the files named
yarn test:tooling            # tests for the root scripts, turbo.json and Vitest configs (test/tooling/)
yarn check-barrel-exports    # every src/effect/ module re-exported from its index.ts, nothing from internal/
yarn license:check           # licence header on every .ts/.js/.mjs/.cjs/.sh file (.licenserc.yaml; needs Docker)
yarn license:fix             # add missing headers; never replaces a wrong one; puts it above a .js/.mjs shebang: move that back
yarn verify:check            # typecheck, typecheck:root, format:check, lint, lint:root, check-barrel-exports
yarn verify:test             # the unit lane, plus test:tooling
yarn verify:integration      # the integration lane
yarn verify                  # verify:check, verify:test and verify:integration
yarn changed-files           # files changed since HEAD, untracked included, NUL-separated
yarn format:changed          # format:file on changed-files, uncommitted work vs HEAD (scripts/format-changed.mjs)
yarn lint:changed            # turbo lint lint:root --affected: the branch vs main, not just uncommitted work
yarn els:changed             # Effect language service on changed packages/**/*.ts vs HEAD; warnings fail (--strict)
yarn verify:changed          # format:changed, lint:changed, then els:changed
yarn publint                 # publish build, then publint --strict on the package
yarn package                 # publish build, then npm pack (the .tgz lands in the package folder)
yarn clean                   # remove dist, coverage, reports and tsconfig.*.tsbuildinfo
pre-commit run --all-files   # every commit-stage hook in .pre-commit-config.yaml; needs pre-commit (DEV_GUIDE.md → Local setup)
pre-commit run --hook-stage manual --all-files gitleaks-tree   # the manual-stage hook CI's pre-commit job also runs (.github/workflows/pre-commit.yml)
yarn changeset status --since=origin/main   # the CI changeset check: fails if a package changed without one

cd packages/platform-js      # the package folder
yarn run -T vitest run src/effect/test/Hex.test.ts   # one test file
```

`-T` runs a tool installed at the workspace root. Each test lane writes to its own `coverage/<lane>` and
`reports/<lane>` folder (`unit`, `integration`, or `all` for `yarn test`), set by the root `vitest.outputs.ts`.

## Architecture

One package, `packages/platform-js/` (`@midnightntwrk/platform-js`, ESM). Modules live in `src/effect/`, one per domain
type (`Hex`, `NetworkId`, `ContractAddress`, `CoinPublicKey`, `IntegerRange`, `Configuration`, ...), with private
helpers in `src/effect/internal/`. Errors are `TypeId`-based (`src/effect/ParseError.ts`). `tsc` compiles `src/`
straight to `dist/` (`tsconfig.build.json`; `tsconfig.publish.json` drops the maps for publishing). The package ships
`dist/` (`.js` and `.d.ts`) plus `LICENSE`, `NOTICE`, `README.md` and `package.json`.

The `.ts` source is the source of truth: relative imports end in `.ts`, and `tsc` rewrites them to `.js`
([ADR-0003](docs/decisions/0003-typescript-source-as-source-of-truth.md)). Public entry points are the `exports` in the
package's `package.json`, which point at `dist/` (`types`, `import` and `default` conditions, ESM only); changing one is
a public API change. `typesVersions` mirrors `effect` and `effect/*` for `node10` consumers, which ignore `exports`
([ADR-0004](docs/decisions/0004-keep-node10-subpath-types.md)).

## Testing

**TDD is mandatory** for feature and bug-fix work: design the test, observe it fail for the expected reason, let the
user review it, then implement. **A confirmed-failing test must never be weakened to fit the implementation**: escalate
to the user instead. Full loop: the `test-first` skill (Matt's `tdd`, which `/implement` calls, runs inside it).

Unit tests only today (the `integration` lane is empty): `*.test.ts` in a `test/` folder beside the source
(`src/effect/test/`, ADR-0006), using `@effect/vitest` and `effect/FastCheck` property tests. Hard rules load from
`.claude/rules/testing.md`; tiers: `DEV_GUIDE.md` → Testing Tiers.

## Versioning

Every PR that changes a package needs a changeset; CI's `Check for Changeset` fails without one. `yarn changeset` is
interactive, so an agent writes the `.changeset/<name>.md` file directly (format, bumps and the empty changeset:
`DEV_GUIDE.md` → Versioning & releases), then runs the changeset check in Build Commands.

## Coding Standards

This codebase follows functional programming principles **rigorously**: immutability (no `let`/loops/mutation), `Either`
for pure logic vs `Effect` for side effects, parse-don't-validate, total functions, typed errors. The hard rules
(including JSDoc requirements for public APIs) load from `.claude/rules/functional-style.md` when source code is
touched; full rationale and worked examples: `docs/CodingConventions.md`.

## Common Gotchas

- **Tests sit beside the source** in `src/<folder>/test/` and import it by relative path (`../Hex.ts`), so they never
  need a build and never test a stale `dist/`. Import public modules, not `internal/`. A new `effect/` module is also
  re-exported from `src/effect/index.ts`; `test/` folders are not.
- **The type-check is clean**, and CI's `General Checks` job fails on any type error: every error `yarn typecheck`
  reports is yours to fix. CI jobs: `DEV_GUIDE.md` → Continuous integration.
- **TypeScript stays on 6.0** (`~6.0.x`): typescript-eslint supports only `<6.1.0`; don't bump to 6.1+ or 7 without
  revisiting [ADR-0002](docs/decisions/0002-stay-on-typescript-6.md).
- **Root dev tool versions live in the Yarn catalog** (`.yarnrc.yml`), and the root `devDependencies` say `"catalog:"`.
  Never `yarn up` or `yarn add -D` a root tool: Yarn writes an inline range into the root `package.json` and the tool
  leaves the catalog. Edit `.yarnrc.yml` and run `yarn` instead. Never write `catalog:` in `packages/*/package.json`:
  npm packs and publishes the package, and would ship the `catalog:` value unresolved. CI's `scripts/check-manifests.sh`
  fails on either. Keep the root `effect` range equal to the package's. Rule and reason: `DEV_GUIDE.md` → Dependency
  versions.
- **Turbo's cache can be stale** after branch switches or rebases: bypass with `--force` (`yarn dist --force`).
- **Effect skills** in `.claude/skills/effect-*` come from two places. `effect-ts` is vendored Effect v3 guidance from
  Claude-Matrix (MIT), not managed by a CLI: edit it only with `.claude/skills/effect-ts/ATTRIBUTION.md` updated.
  `effect-v3-to-v4` is managed by the `skills` CLI and pinned in `skills-lock.json` (copy install mode): never hand-edit
  it; update with `npx skills update` (`docs/ClaudeCode.md`).

<!-- Set up by /setup-matt-pocock-skills. Edit it by hand, together with docs/agents/*.md.
     Do not re-run the skill: its defaults create bare labels and docs/adr/. -->

## Agent skills

### Issue tracker

Issues live in GitHub Issues for `midnightntwrk/platform-js`, through the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The skills' five triage roles map onto existing org labels (`status:untriaged`, `question`, `wontfix`); never create the
skills' bare default labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` at the repo root, and ADRs in `docs/decisions/` in MADR format. This overrides the
skills' `docs/adr/` path and minimal ADR format. See `docs/agents/domain.md`.
