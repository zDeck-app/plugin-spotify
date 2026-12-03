# Spotify for zDeck

This plugin's MIT-licensed code controls Spotify desktop on **macOS only** through local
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

After enabling the plugin, open a control's **Icon** picker and search **Spotify**. **spotify / Media** provides **Spotify 1** (official black) and **Spotify 2** (official green), independently of its action. Existing icon IDs and action defaults are retained. The top-level Settings thumbnail now uses the same official green icon. There are **two unique assets, three embedded references** in `manifest.json`; no network fetch is needed. Picked images are copied into the deck and remain available after disabling the plugin; existing deck copies are not replaced automatically.

- `assets/spotify-black.svg`: unmodified `Primary_Logo_Black_RGB.svg` from Spotify's official icon ZIP.
- `assets/spotify-green.svg`: unmodified `Primary_Logo_Green_RGB.svg` from that ZIP, also used for the thumbnail.

See [NOTICE](NOTICE) for the official download URL, retrieval date, original member names and full SHA-256 hashes. These are exact official bytes, not redraws or recolored/resized/re-encoded derivatives. Spotify logos/trademarks are **not MIT-licensed plugin code**. The ZIP has no license file; official sourcing does not establish blanket redistribution permission. No affiliation or endorsement is implied.

[Spotify's guidelines](https://developer.spotify.com/documentation/design#using-our-logo) allow icon-only use for limited space or established branding, specify at least **21px**, an exclusion zone of half the icon height, green on black/white backgrounds, black on light backgrounds and white on dark backgrounds, and prohibit alterations. These fixed-color assets do not adapt to themes. The host cannot ensure background, minimum rendered size or clear-space compliance. The guidelines also restrict application logos/naming and co-branding: integration identification is not a claim of legal permission or compliance. Review applicable terms before distribution.

The old gray redraw, unknown-provenance WebP and unattributed thumbnail are removed from new payloads, but **remain in retained Git history**. No history scrubbing or retroactive licensing is claimed.

The existing host accepts SVG base64 data URLs in image context (not inline markup), at most 8192 characters per reference and 16384 bytes for the manifest; there is no intrinsic dimension cap in this icon schema. Both official SVGs keep their original `viewBox="0 0 236.05 225.25"`. Their data URLs are 1682 (black) and 1702 (green) characters. Official PNGs exceed the per-reference cap without transformation, so SVG is used. No limits or allowed formats were loosened.

To update an embedded icon, base64-encode unmodified official bytes and update all matching manifest references, NOTICE and digest tests. Tests pin asset/source correspondence and verify every embedded reference and the archive's exact asset set offline.

## Spotify and macOS permissions

Spotify must be installed at `/Applications/Spotify.app` and already open with a playable context. Play, pause, play-pause, next, previous and Spotify volume (integer 0–100) are supported. Volume is player volume, not system volume.

The first intentional Read state or Run may request Automation permission for the actual launching application to control Spotify. Allow only a launcher/plugin you trust in **System Settings → Privacy & Security → Automation**. An approval for Terminal may not apply to the desktop app. Accessibility and Full Disk Access are not required by this reference.

On timeout, disconnect, crash or an unknown outcome, check Spotify before retrying manually. A command may already have applied. There is no automatic retry. Live Spotify/Automation and real-phone operation require separate device testing.
