# Spotify for zDeck

This MIT-licensed plugin controls Spotify desktop on **macOS only** through local
JavaScript for Automation (`/usr/bin/osascript`). Windows/Linux return
`unsupported_platform`; no parity is claimed. It uses no Spotify Web API,
credentials or OAuth. Node.js **22.18.0+** must be installed; Node is not bundled.

## Local standalone status

Version **0.1.1**, stable plugin ID `spotify`, protocol `1`. The npm name
`@zdeck/plugin-spotify` is unpublished. The user confirms ownership of the npm
scope `@zdeck` and GitHub organization `zDeck-app`.
https://github.com/zDeck-app/plugin-spotify is a **planned, unpublished** repository,
not an available remote. Nothing here was pushed, published or signed. This is
not a replacement for the historical signed 0.1.0 registry artifact. Original
Zane Helton authorship, MIT notices and plugin-only Git history are retained;
see [NOTICE](NOTICE) for source commits and SDK hashes.

## Develop, test and build independently

From this repository root, with Node >=22.18.0:

```sh
npm install --ignore-scripts --no-audit --no-fund
npm test
npm run build
npm pack --ignore-scripts --pack-destination /absolute/existing/temp/directory
```

The only development dependency is pinned `fflate@0.8.3`. Tests inject fake process
and installation checks; they never control Spotify or run AppleScript. Packaging
reads local files only, never evaluates the plugin and needs no app checkout.
Tests also stage an isolated standalone copy and check the npm tarball contract.

The exact four SDK files in `vendor/plugin-sdk` are copied from the extraction
source. Although labeled 0.1.0, they include extensions missing from the published
SDK 0.1.0: **do not replace them with the npm SDK**. Source imports use these
vendored files; packaging rewrites only their import specifiers to the ordinary
host-required `node_modules/@zdeck/plugin-sdk` layout. No other runtime dependency
is needed: Spotify and the SDK import only Node built-ins and local files.

`npm run build` produces a deterministic, unsigned **dist/spotify.zdx** ZIP with
root manifest, entrypoint, core, metadata, README, LICENSE, NOTICE, both icon
assets and the four SDK files as ordinary files. Recipients need no npm install.
The npm wrapper includes only the prebuilt archive, info.md, LICENSE and npm's
automatic package.json/README. It has no runtime dependencies or lifecycle hooks:
**build before packing**. Generated dist, node_modules and tarballs are ignored.

## Install and enable deliberately

1. Review source, origin, licenses and the unsigned archive. Plugins are not
   sandboxed and can access user-level files, network and OS permissions.
2. In a compatible zDeck desktop host, select the local `.zdx` archive using the
   plugin archive installer. Review identity `spotify` / `0.1.1` before confirming.
   Installation is separate from trust, enablement and live execution. Never
   overwrite an existing plugin ID without reviewing/backing it up yourself.
3. Select Spotify, acknowledge trust and enable it deliberately. Node is detected
   by the host; install Node >=22.18 and refresh if it is missing.
4. Read state or add actions from the editor's Plugins category and intentionally
   Run when ready. Preview is simulated. There is no automatic polling or action
   replay. The host may restore enablement only for an unchanged trusted package;
   live execution remains session-only.

Build/pack never install, trust or enable anything. Local mocked/packaging tests
are not native desktop-installation or phone verification.

## Provided control icons and attribution

After enabling the plugin, open a control's **Icon** picker and search **Spotify**. **spotify / Media** provides **Spotify 1** (monochrome) and **Spotify 2** (original) for any control, independently of its action. The existing Settings thumbnail and action defaults are unchanged. Both images are embedded in `manifest.json`; packaged installations need no external asset files or network access. The archive also retains their editable source assets. Picked images are copied into the deck and remain available after disabling the plugin.

- **Monochrome:** path from [Simple Icons' Spotify SVG](https://github.com/simple-icons/simple-icons/blob/develop/icons/spotify.svg), under [CC0 1.0 Universal](https://github.com/simple-icons/simple-icons/blob/develop/LICENSE.md) ([legal text](https://creativecommons.org/publicdomain/zero/1.0/legalcode)). Source geometry is unchanged; presentation metadata was removed and a neutral `#80868e` fill added for visibility on both light and dark app surfaces. SVG image documents cannot inherit the app's `currentColor`, so this is intentionally a fixed neutral tone, not a theme-dependent color. Editable source: `assets/spotify-monochrome.svg` in the repository.
- **Original:** user-supplied `spotify.webp` from Downloads; resized from 3840×3840 to 96×96 using Pillow's `thumbnail`, then saved as lossless WebP without recoloring. Repository asset: `assets/spotify-original.webp`. The supplied file's upstream provenance/license was not provided; it is not covered by this plugin's MIT license.

Spotify and its logo are trademarks of Spotify. CC0 does not grant trademark rights, and neither logo is claimed under the plugin's MIT license. These icons identify the integration; no affiliation or endorsement is implied. Review Spotify's applicable brand terms before redistribution.

To update an embedded icon, base64-encode its asset bytes and replace the corresponding `icons[].src` data URL in `manifest.json`; keep the existing per-image and total manifest limits. The focused icon test checks asset/manifest agreement.

## Spotify and macOS permissions

Spotify must be installed at `/Applications/Spotify.app` and already open with a playable context. Play, pause, play-pause, next, previous and Spotify volume (integer 0–100) are supported. Volume is player volume, not system volume.

The first intentional Read state or Run may request Automation permission for the actual launching application to control Spotify. Allow only a launcher/plugin you trust in **System Settings → Privacy & Security → Automation**. An approval for Terminal may not apply to the desktop app. Accessibility and Full Disk Access are not required by this reference.

On timeout, disconnect, crash or an unknown outcome, check Spotify before retrying manually. A command may already have applied. There is no automatic retry. Live Spotify/Automation and real-phone operation require separate device testing.
