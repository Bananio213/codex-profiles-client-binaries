# Codex Profiles Client

Windows customer binary distribution. No development source or build scripts are stored in this repository.

## Release 1.0.0.13

Download the EXE from Releases. Its checksum is in the matching `.sha256` file. `release.json` contains the exact signed release payload and RSA-SHA256 signature. The official client embeds the publisher verification key and verifies server update manifests before downloading updates.

This build includes .NET obfuscation, minified JS/VSIX, device proof and short-lived service access. User data is stored under `%LOCALAPPDATA%\CodexProfilesClient`.

The executable is not Authenticode-signed. The free publisher manifest signature authenticates update metadata; it is separate from Windows publisher trust.