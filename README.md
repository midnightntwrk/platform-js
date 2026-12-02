# platform-js

<!-- prettier-ignore -->
> [!WARNING]
> **This repository is not live yet.** platform-js is moving here from
> [`midnightntwrk/midnight-sdk`](https://github.com/midnightntwrk/midnight-sdk), and nothing has been released from this
> repository. Until the first release, treat its issues as placeholders: their scope and details may change.

[`@midnightntwrk/platform-js`](https://www.npmjs.com/package/@midnightntwrk/platform-js) provides core abstractions,
utilities and types for building services and libraries that work with the Midnight blockchain. Other Midnight libraries
and tools build on it, including [midnight-js](https://github.com/midnightntwrk/midnight-js) and
[compact-js](https://github.com/midnightntwrk/compact-js).

It is written in TypeScript with [Effect](https://effect.website/). Values are branded types (a plain type, such as
`string`, tagged so that only a validated value fits), and parsing fails with a typed `ParseError`.

## Install

```shell
npm install @midnightntwrk/platform-js
```

The package is ESM only. TypeScript consumers should set `moduleResolution` to `NodeNext`, `Node16` or `Bundler`. A
CommonJS project (no `"type": "module"`) must use `NodeNext` on TypeScript 5.8 or later, or `Bundler`: under `Node16`,
or `NodeNext` before 5.8, TypeScript rejects importing an ES module from CommonJS (TS1479). Projects still on `node10`
(`"moduleResolution": "node"`) get the types for `effect` and `effect/*` subpaths through `typesVersions`, but
TypeScript 6.0 deprecates `node10`, so plan to move off it.

Versions up to 3.0.0 were published from [`midnightntwrk/midnight-sdk`](https://github.com/midnightntwrk/midnight-sdk).
With the first release from this repository, the package moves to the `@midnightntwrk` scope, matching the GitHub
organisation.

## Usage

Import the modules from the package root, or one module at a time from `@midnightntwrk/platform-js/effect/<Module>`:

```ts
import { Hex, IntegerRange, NetworkId, NetworkIdMoniker } from '@midnightntwrk/platform-js';
import { Either } from 'effect';

// Parse a hex string: Right with its parts, or Left with a ParseError.
const parsed = Hex.parseHex('0xdeadbeef');
if (Either.isRight(parsed)) {
  parsed.right.hasPrefix; // true
  parsed.right.byteChars; // 'deadbeef'
}

// Brand constructors validate their input and throw if it is invalid.
const plain = Hex.PlainHex('deadbeef');
Hex.PlainHex('0xdeadbeef'); // throws: a prefixed string is not PlainHex

// Network IDs.
const preview = NetworkId.make(NetworkIdMoniker.NetworkIdMoniker('preview'));
NetworkId.equals(preview, NetworkId.MainNet); // false

// Integer ranges.
const byte = IntegerRange.inclusive([0, 255]);
IntegerRange.contains(byte, 256); // false
```

## Modules

| Module             | What it holds                                                             |
| ------------------ | ------------------------------------------------------------------------- |
| `Hex`              | Hex-encoded strings, with or without a `0x` prefix, and a parser for them |
| `NetworkId`        | Midnight network identifiers, including `MainNet`                         |
| `NetworkIdMoniker` | The validated name of a Midnight network, such as `preview`               |
| `ContractAddress`  | Hex-encoded contract addresses, 32 bytes long                             |
| `CoinPublicKey`    | Public keys that can receive Zswap coins, as hex or Bech32m               |
| `SigningKey`       | Signing keys, tagged with their signature scheme (`schnorr` or `ecdsa`)   |
| `DomainSeparator`  | Hex-encoded token domain separators, 32 bytes long                        |
| `IntegerRange`     | Integer ranges, inclusive or exclusive of their maximum                   |
| `Configuration`    | Effect services and a layer that read configured keys and the network     |
| `ParseError`       | The typed error returned when a string fails to parse                     |

## Repository layout

- [`packages/platform-js/`](packages/platform-js/): the package. Modules live in `src/effect/`, one per domain type,
  with their tests in `src/effect/test/`.
- [`docs/`](docs/): coding conventions, the agentic workflow and the Claude Code setup.
- [`docs/decisions/`](docs/decisions/): architectural decision records (ADRs).

The repository is a Yarn 4 and Turborepo workspace
([ADR-0001](docs/decisions/0001-turborepo-workspace-with-packages-folder.md)).

## Development

You need Node.js (the version is pinned in [`.nvmrc`](.nvmrc)) and Yarn 4 (through Corepack). From the repository root:

```shell
nvm use && corepack enable
yarn          # install dependencies
yarn dist     # build all packages
yarn test     # run the full test suite
yarn lint     # lint each package and the root configs
```

[`DEV_GUIDE.md`](DEV_GUIDE.md) covers setup, branch naming, single-test commands, testing tiers, CI and releases.

## Contributing and documentation

- [`CONTRIBUTING.md`](CONTRIBUTING.md): how to contribute, with links to the repository guides.
- [`DEV_GUIDE.md`](DEV_GUIDE.md): setup, commands, testing and releases.
- [`docs/CodingConventions.md`](docs/CodingConventions.md): the functional programming conventions the code follows.
- [`docs/decisions/`](docs/decisions/): why the repository is built the way it is.
- [`SECURITY.md`](SECURITY.md): how to report a security issue.
- [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md): the code of conduct.
- [`packages/platform-js/README.md`](packages/platform-js/README.md): the platform-js package.

## Licence

[Apache 2.0](LICENSE).

### Software Package Data Exchange (SPDX)

Every source file starts with this header, which carries the Software Package Data Exchange (SPDX) short-form
identifier. Shell scripts use `#` comments. The header goes after the shebang, in any file that has one. The
`License Header Check` workflow checks it ([`DEV_GUIDE.md` → Licence headers](DEV_GUIDE.md#licence-headers)).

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
