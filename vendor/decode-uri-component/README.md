# SDK 57 decoder compatibility backport

Source: `decode-uri-component@0.5.1` from the npm registry, upstream
https://github.com/SamVerschueren/decode-uri-component (MIT, included license).
Tarball SHA-1: `7f66b25bf435df723f9af55713dcf860a1c297d2`.

Only adaptation: replace `export default function decodeUriComponent` with
`module.exports = function decodeUriComponent`. All decoding logic is unchanged.
Expo Router 57 depends on query-string 7, which calls this CommonJS export directly;
overriding to upstream's ESM package would break that interface.

This carries upstream's linear decoder for GHSA-vcc3-ghjq-m6fr and
GHSA-qr28-fpjm-wq7f without upgrading the Expo SDK. The hostile-query regression
test exercises the actual installed query-string dependency in a timed subprocess.
Remove the override when a compatible Expo Router release includes the fixed decoder.
