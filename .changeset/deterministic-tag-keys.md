---
'@midnightntwrk/platform-js': major
---

**BREAKING CHANGE:** the `Context.Tag` keys of the `Configuration` services now follow the Effect language service's
deterministic key pattern: the package name, the module's path under `src/` and the service name. They replace the `#`
keys that the move to the `@midnightntwrk` scope set in `4.0.0-rc.0`.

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
class Network extends Context.Tag('@midnightntwrk/platform-js/Configuration#Network')<Network, NetworkId.NetworkId>() {}
// after
import { Network } from '@midnightntwrk/platform-js/effect/Configuration';
```
