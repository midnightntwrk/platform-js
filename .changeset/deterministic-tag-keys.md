---
'@midnightntwrk/platform-js': major
---

**BREAKING CHANGE:** the `Context.Tag` keys of the `Configuration` services now follow the Effect language service's
deterministic key pattern: the package name, the module's path under `src/` and the service name.

| Service   | `3.0.0`                                             | `4.0.0-rc.0`                                       | Now                                                       |
| --------- | --------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------- |
| `Keys`    | `@midnight-ntwrk/platform-js/Configuration#Keys`    | `@midnightntwrk/platform-js/Configuration#Keys`    | `@midnightntwrk/platform-js/effect/Configuration/Keys`    |
| `Network` | `@midnight-ntwrk/platform-js/Configuration#Network` | `@midnightntwrk/platform-js/Configuration#Network` | `@midnightntwrk/platform-js/effect/Configuration/Network` |

A tag's key is its runtime identity, so a layer built with an older version does not provide this version's `Keys` or
`Network` services, and a tag rebuilt from an old key string resolves nothing.

To migrate, use the exported tags rather than a key string, and move every dependent to this version together:

```ts
// before
class Network extends Context.Tag('@midnightntwrk/platform-js/Configuration#Network')<Network, NetworkId.NetworkId>() {}
// after
import { Network } from '@midnightntwrk/platform-js/effect/Configuration';
```
