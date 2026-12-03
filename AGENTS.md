# Spotify plugin

Use `dev` only as the default branch; no `main`. Commit coherent changes with
tests. Never create remotes, push, publish, sign or deploy unless asked. The
user confirms ownership of npm scope `@zdeck` and GitHub organization
`zDeck-app`. Source: https://github.com/zDeck-app/plugin-spotify (branch `dev`).
The npm wrapper is unsigned: do not imply a signed release, or an installation
or live-operation guarantee it does not have.

Independent workflow (Node >=22.18.0):

```sh
npm install --ignore-scripts --no-audit --no-fund
npm test
npm run build
npm pack --ignore-scripts --pack-destination /absolute/existing/temp/directory
```

Build before packing: no install/prepare/prepublish hooks. The npm wrapper has
no runtime dependencies. Only dist/spotify.zdx, info.md, LICENSE and npm's
automatic README/package.json belong in its tarball. Do not commit generated
dist, node_modules, .zdx or .tgz files. Preserve stable ID/protocol, original
MIT notices, split history, exact vendored SDK bytes/hashes and icon attribution.
Never replace the historical signed 0.1.0 release with these unsigned new bytes.

Only mocked first-party runtime tests and offline packaging checks are allowed.
Do not run live Spotify, osascript/AppleScript, external services, credentials or
host/deploy integrations. Keep macOS-only behavior explicit; Windows/Linux are
unsupported. Mocked checks prove no native/live parity. Avoid writes to the app,
registry, Home Assistant or parallel stock-quotes repositories.
