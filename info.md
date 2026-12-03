# Spotify for zDeck

Control the local Spotify desktop player on macOS: play, pause, toggle playback,
next/previous track and player volume (integer 0–100). Read a manually requested
snapshot of title, artist, playback state and volume. No Spotify Web API, OAuth,
credentials, automatic polling or command retries are used.

Version 0.1.1 is a local unsigned standalone package, not a published npm release
or signed registry release. The npm name is @zdeck/plugin-spotify. The user
confirms ownership of npm scope @zdeck and GitHub organization zDeck-app.
https://github.com/zDeck-app/plugin-spotify
is the planned, unpublished repository URL. The npm wrapper carries prebuilt
dist/spotify.zdx; npm installation does not install or enable a zDeck plugin.

Requires macOS, Spotify installed at /Applications/Spotify.app and already open
with a playable context, Node.js 22.18.0 or newer (not bundled), and a compatible
zDeck desktop host. Windows and Linux are unsupported and return
unsupported_platform. Intentional reads/actions may require macOS Automation
permission for the launcher. Player volume is not system volume. On an uncertain
outcome, inspect Spotify before manually retrying: the command may have applied.

The archive bundles its exact SDK snapshot and icon assets; no recipient npm
install or network asset fetch is needed. MIT licensed code, originally by
Zane Helton; source/SDK provenance is included in NOTICE. Two unmodified official
Spotify SVG assets provide Spotify 1 (black) and Spotify 2 (green); the top-level
thumbnail reuses green (three embedded references). Official source/member names
and SHA-256 hashes are recorded in NOTICE inside the archive. These logos are
not MIT-licensed code; the source ZIP has no license file. Review Spotify's terms
and README.md for background, size, clear-space and legal limitations; host
rendering cannot ensure compliance. Superseded images remain in Git history,
not new payloads. No affiliation or endorsement.
No screenshot is supplied. Mocked tests and offline packaging checks do not
prove live Automation, native installation, or phone operation.
