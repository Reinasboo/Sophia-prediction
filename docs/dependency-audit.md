# Dependency audit

Last reviewed: 2026-12-04. `npm audit --json` reported 9 advisories (6 high, 3 moderate, 0 critical). This is an open release risk; a green build or test suite does not make the dependency audit clean.

## Findings and current constraints

| Dependency path | Finding | Current assessment |
| --- | --- | --- |
| `@discord/embedded-app-sdk@2.5.0` → `zod@3` | Zod memory exhaustion for oversized constrained collections ([GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)). | The app uses the SDK in its Discord Activity launch flow. The SDK's current published version depends on Zod 3 and bundles its own Zod 3 implementation. The app's top-level Zod is 4.6.7, but that does not patch the SDK's bundled copy. Upgrade or replace this SDK only with a tested equivalent Activity authorization flow. |
| `@pm-amm/sdk` → `@solana/spl-token` → `@solana/buffer-layout-utils` → `bigint-buffer@1.1.5` | `toBigIntLE()` buffer overflow ([GHSA-3gc7-fjrx-p6mg](https://github.com/advisories/GHSA-3gc7-fjrx-p6mg)); no patched release is listed. | This is part of the protocol SDK account decoding path and cannot be removed without changing the supported on-chain protocol client. Sophia checks account owner, exact account length, discriminator, mint and wallet ownership before using decoded values; the integer layouts currently used by the dependency are fixed widths (8–32 bytes). These checks reduce exposure through Sophia's current read path; they do not remediate the vulnerable package itself. |
| `@solana/web3.js@1.99.0` → `jayson@4.3.0` → `stream-json@1.9.1` | Three moderate advisories covering path-filter complexity ([GHSA-528h-pc64-c93x](https://github.com/advisories/GHSA-528h-pc64-c93x)), JSONC rescanning ([GHSA-hqr4-qq8f-hg3x](https://github.com/advisories/GHSA-hqr4-qq8f-hg3x)), and prototype pollution ([GHSA-mjw6-4jj6-33hc](https://github.com/advisories/GHSA-mjw6-4jj6-33hc)). | Sophia uses `web3.js` HTTP JSON-RPC connections; application code does not expose Jayson TCP/TLS clients or its stream parser. The fixes are in `stream-json` 3.6.0, an ESM major that is not compatible with Jayson 4's CommonJS imports and `^1.9.1` API constraint. `npm audit fix` proposes `web3.js` 3.2.1, a major migration affecting the current wallet and AMM SDK integrations. Do not force either change without a protocol-level migration and end-to-end acceptance. |

## Release follow-up

1. Re-run `npm audit --json` before every production release and compare the dependency tree with this review.
2. Track upstream releases for Discord's Activity SDK, `bigint-buffer`, the protocol SDK, Jayson, and the Solana client stack.
3. Plan a versioned `web3.js` migration with wallet serialization, AMM SDK, transaction matching, devnet signing, and funded acceptance coverage before adopting v3.
4. Keep exact account validation in the protocol read path and add adversarial account-data tests if any decode shape changes.

This document records containment and compatibility limits, not a security clearance. The current audit is nonzero and must remain visible in release decisions.
