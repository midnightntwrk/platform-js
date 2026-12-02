# Key service tags with the Effect language service's deterministic pattern

- Status: accepted
- Date: 2026-12-02

Technical Story: [#87](https://github.com/midnightntwrk/platform-js/issues/87)

## Context and Problem Statement

A `Context.Tag` key is the tag's runtime identity: two tags with the same key resolve the same service, and a consumer
that builds its own tag from the key string, or mixes two copies of the package, depends on the exact string. Changing a
key is therefore a breaking change. The Effect language service's `deterministicKeys` rule, an `error` in
`tsconfig.base.json`, expects each key to be derived from the package name, the source path under `src/` and the class
name. The class name is dropped when it equals the file name, ignoring case. The `Configuration` tags `Keys` and
`Network` used a hand-written `<package>/Configuration#<Name>` key and turned the rule off on each. Which key should
service tags carry?

The rule's `error` target checks only `Data.TaggedError` and `Schema.TaggedError` classes. This repo's errors use
`TypeIdError` (`packages/platform-js/src/effect/ParseError.ts`), so they fall outside the rule and this decision.

## Decision Drivers

- A tag's key can only change in a major release, so the pattern must be settled once and kept.
- The key should be predictable from where the class lives, without a hand-written string to review.
- The lint rule should run on every tag with no suppression.
- 4.0.0 already changes both keys (the scope rename), so renaming them again before 4.0.0 is stable costs no extra
  major.

## Considered Options

- The language service's default pattern, with `src/` skipped: `@midnightntwrk/platform-js/effect/Configuration/Keys`
- The default pattern with `src/effect/` skipped: `@midnightntwrk/platform-js/Configuration/Keys`
- Keep the hand-written keys and suppress the rule on each tag

## Decision Outcome

Chosen option: "The language service's default pattern, with `src/` skipped", because the key then mirrors the public
import path (`@midnightntwrk/platform-js/effect/Configuration`) plus the class name, the rule runs with no suppression,
and `tsconfig.base.json`'s `keyPatterns` need no change.

### Positive Consequences

- Every new service tag gets its key from the rule. The editor and `yarn els:changed` (uncommitted work vs `HEAD`) flag
  a key that drifts. CI does not run the language service; the unit test in
  `packages/platform-js/src/effect/test/Configuration.test.ts` pins the `Keys` and `Network` keys.
- A reader can tell from the key which module defines the tag.

### Negative Consequences

- Moving or renaming a module or tag class makes the rule require a new key, and adopting it is a breaking change.
- 4.0.0 changes the `Keys` and `Network` keys from both 3.0.0 (`@midnight-ntwrk/platform-js/Configuration#Keys`) and
  4.0.0-rc.0 (`@midnightntwrk/platform-js/Configuration#Keys`). Consumers should use the exported tags, never a key
  string.

## Pros and Cons of the Options

### The language service's default pattern, with `src/` skipped

- Good, because the key mirrors the public import path plus the class name.
- Good, because the rule checks every key, with no suppression and no change to `keyPatterns`.
- Bad, because moving or renaming a module or tag class makes the rule require a new key, and adopting it is a breaking
  change.

### The default pattern with `src/effect/` skipped

- Good, because the key is shorter.
- Bad, because the key no longer matches the import path, which includes `effect/`.
- Bad, because it changes the shared `keyPatterns` for every future service tag.

### Keep the hand-written keys and suppress the rule

- Good, because 4.0.0 changes the keys only once.
- Bad, because every tag needs a suppression comment, and nothing checks a new key's shape.
- Bad, because the rename still costs a major later; after 4.0.0 it would be a 5.0.0 of its own.
