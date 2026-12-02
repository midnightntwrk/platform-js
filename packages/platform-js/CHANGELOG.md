# @midnightntwrk/platform-js

## 4.0.0

### Major Changes

- 14cbfdc: **BREAKING CHANGE:** the package is now built with `tsc` straight to `dist/` and published as ESM only. Each
  entry in `exports` (`.`, `./effect`, `./effect/*`) has `types`, `import` and `default` conditions, all pointing at the
  ESM build in `dist/`; `default` no longer points at CommonJS files the package never shipped. The
  `effect/*/package.json` stub folders are gone; `typesVersions` now maps `effect` and `effect/*` into `dist/` in their
  place, so TypeScript projects on the old `node10` module resolution still get the types for `effect` and `effect/*`
  subpaths. `NodeNext`, `Node16` or `Bundler` is still the recommended setting: TypeScript 6.0 deprecates `node10`.
  Imports through the package's exported paths need no change; code that imported files by their location inside the
  package must use the exported paths. A CommonJS TypeScript project must use `NodeNext` on TypeScript 5.8 or later, or
  `Bundler`: under `Node16`, or `NodeNext` before 5.8, TypeScript reports TS1479 for an ES module imported from
  CommonJS.
- f90464e: **BREAKING CHANGE:** the `Context.Tag` keys of the `Configuration` services now follow the Effect language
  service's deterministic key pattern: the package name, the module's path under `src/` and the service name. They
  replace the `#` keys that the move to the `@midnightntwrk` scope set in `4.0.0-rc.0`.

  | Service   | `3.0.0`                                             | `4.0.0-rc.0`                                       | Now                                                       |
  | --------- | --------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------- |
  | `Keys`    | `@midnight-ntwrk/platform-js/Configuration#Keys`    | `@midnightntwrk/platform-js/Configuration#Keys`    | `@midnightntwrk/platform-js/effect/Configuration/Keys`    |
  | `Network` | `@midnight-ntwrk/platform-js/Configuration#Network` | `@midnightntwrk/platform-js/Configuration#Network` | `@midnightntwrk/platform-js/effect/Configuration/Network` |

  A tag's key is its runtime identity, so a layer built with an older version does not provide this version's `Keys` or
  `Network` services, and a tag rebuilt from an old key string resolves nothing. A mismatch shows up in one of three
  ways: typed code gets an unmet requirement at compile time; untyped code dies with `Service not found: <key>`; and
  `Effect.serviceOption` or `Context.getOption` returns `None`, with no error.

  To migrate, use the exported tags rather than a key string, and move every dependent to this version together:

  ```ts
  // before
  import * as Context from 'effect/Context';
  import * as NetworkId from '@midnightntwrk/platform-js/effect/NetworkId';
  class Network extends Context.Tag('@midnightntwrk/platform-js/Configuration#Network')<
    Network,
    NetworkId.NetworkId
  >() {}
  // after
  import { Network } from '@midnightntwrk/platform-js/effect/Configuration';
  ```

- 947b5c5: **BREAKING CHANGE:** the package is now published as `@midnightntwrk/platform-js` (the npm scope without the
  dash) instead of `@midnight-ntwrk/platform-js`. There is no alias under the old name: versions up to `3.0.0` stay on
  npm as `@midnight-ntwrk/platform-js` and get no further releases. The `Context.Tag` keys of the `Configuration`
  services (`Keys`, `Network`) move to the new scope too, for example
  `'@midnightntwrk/platform-js/Configuration#Network'`. A layer built with the old package does not provide the new
  package's `Keys` or `Network` services, so move every dependent to the new scope together.

  To migrate, swap the dependency and update every import:

  ```sh
  npm uninstall @midnight-ntwrk/platform-js
  npm install @midnightntwrk/platform-js
  ```

  ```ts
  // before
  import { Hex } from '@midnight-ntwrk/platform-js';
  import * as NetworkId from '@midnight-ntwrk/platform-js/effect/NetworkId';
  // after
  import { Hex } from '@midnightntwrk/platform-js';
  import * as NetworkId from '@midnightntwrk/platform-js/effect/NetworkId';
  ```

### Patch Changes

- 0813b8c: Ship a `NOTICE` file in the package, beside the `LICENSE`, and replace the inherited licence header in every
  source file with the platform-js one. No API change.

## 4.0.0-rc.0

### Major Changes

- 14cbfdc: **BREAKING CHANGE:** the package is now built with `tsc` straight to `dist/` and published as ESM only. Each
  entry in `exports` (`.`, `./effect`, `./effect/*`) has `types`, `import` and `default` conditions, all pointing at the
  ESM build in `dist/`; `default` no longer points at CommonJS files the package never shipped. The
  `effect/*/package.json` stub folders are gone; `typesVersions` now maps `effect` and `effect/*` into `dist/` in their
  place, so TypeScript projects on the old `node10` module resolution still get the types for `effect` and `effect/*`
  subpaths. `NodeNext`, `Node16` or `Bundler` is still the recommended setting: TypeScript 6.0 deprecates `node10`.
  Imports through the package's exported paths need no change; code that imported files by their location inside the
  package must use the exported paths. A CommonJS TypeScript project must use `NodeNext` on TypeScript 5.8 or later, or
  `Bundler`: under `Node16`, or `NodeNext` before 5.8, TypeScript reports TS1479 for an ES module imported from
  CommonJS.
- 947b5c5: **BREAKING CHANGE:** the package is now published as `@midnightntwrk/platform-js` (the npm scope without the
  dash) instead of `@midnight-ntwrk/platform-js`. There is no alias under the old name: versions up to `3.0.0` stay on
  npm as `@midnight-ntwrk/platform-js` and get no further releases. The `Context.Tag` keys of the `Configuration`
  services (`Keys`, `Network`) move to the new scope too, for example
  `'@midnightntwrk/platform-js/Configuration#Network'`. A layer built with the old package does not provide the new
  package's `Keys` or `Network` services, so move every dependent to the new scope together.

  To migrate, swap the dependency and update every import:

  ```sh
  npm uninstall @midnight-ntwrk/platform-js
  npm install @midnightntwrk/platform-js
  ```

  ```ts
  // before
  import { Hex } from '@midnight-ntwrk/platform-js';
  import * as NetworkId from '@midnight-ntwrk/platform-js/effect/NetworkId';
  // after
  import { Hex } from '@midnightntwrk/platform-js';
  import * as NetworkId from '@midnightntwrk/platform-js/effect/NetworkId';
  ```

Versions up to 3.0.0 were published as `@midnight-ntwrk/platform-js`.

## 3.0.0

### Major Changes

- **BREAKING CHANGE:** `SigningKey.SigningKey` is now an object `{ tag, value }` instead of a branded hex string. The
  shape matches the Ledger 9 signing key. `tag` is the signature scheme (`SignatureKind`) and `value` is the raw key
  (`SigningKey.Value`).

  Migration: replace `SigningKey.SigningKey(hex)` with `SigningKey.make(hex)`, or `SigningKey.make(hex, 'ecdsa')` for an
  ECDSA key. Brand a raw key with `SigningKey.Value(hex)`. Code that read the key as a string reads `key.value`.

- **BREAKING CHANGE:** `Configuration.Keys.getSigningKey()` now returns `Option<SigningKey>` in the new `{ tag, value }`
  shape. The `tag` comes from the new `keys.signingKind` configuration value, and is `'schnorr'` when that is not set.

### Minor Changes

- Add `SigningKey.make` and `SigningKey.Value`, which build a signing key and brand its raw value.
- Add `SigningKey.SignatureKind` (`'schnorr' | 'ecdsa'`), `SigningKey.SignatureKinds` and
  `SigningKey.DefaultSignatureKind` (`'schnorr'`).
- Add the `keys.signingKind` configuration value (`'schnorr'` or `'ecdsa'`).

### Patch Changes

- Update dependencies: `effect` to `^3.21.0` and `@effect/platform` to `^0.96.1`.

## 2.2.4

### Patch Changes

- Update dependencies: `effect` to `^3.20.0` and `@effect/platform` to `^0.95.0`.

## 2.2.2

### Patch Changes

- Update dependencies: `effect` to `^3.19.19` and `@effect/platform` to `^0.94.5`.

## 2.2.0

### Patch Changes

- No API or behaviour change.
- Update dependencies: `effect` to `^3.19.15` and `@effect/platform` to `^0.94.2`, and add `tslib` (`^2.8.1`).

## 2.1.0

### Minor Changes

- First release on npm, with the `effect` modules `CoinPublicKey`, `Configuration`, `ContractAddress`,
  `DomainSeparator`, `Hex`, `IntegerRange`, `NetworkId`, `NetworkIdMoniker`, `ParseError` and `SigningKey`.
