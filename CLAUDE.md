# CLAUDE.md

Working instructions for Claude Code in this repository. See [README.md](README.md) for the user-facing description and [CHANGELOG.md](CHANGELOG.md) for release history.

## What this is

**My Favorite Links** is a Chrome extension (Manifest V3), plain HTML/CSS/JS, no build step, no package.json, no bundler. Everything that ships is the literal source in `Chrome Plug-in/my-favorite-links/`.

## Folder layout

```
my-favorite-links/
├── Chrome Plug-in/
│   └── my-favorite-links/      ← the extension itself — load THIS folder as "unpacked" in Chrome
│       ├── manifest.json       ← name, version, permissions, permanent "key"
│       ├── background.js       ← service worker: right-click (contextMenus) handlers
│       ├── store.js            ← shared data layer over chrome.storage.sync (links, folders, tags)
│       ├── popup.html / .js    ← toolbar popup (★ button / Ctrl+Shift+Y)
│       ├── manager.html/.js/.css ← full manager page (tile grid / list, options_page)
│       ├── about.html / .js    ← About & support page
│       ├── common.css          ← shared styles/theme (light+dark)
│       └── icons/
├── scripts/
│   ├── package.sh               ← zips the extension folder into dist/my-favorite-links-<version>.zip
│   ├── release.sh                ← commit, tag vX.Y.Z, push, create the GitHub Release
│   └── publish-to-github.sh      ← one-time first-publish bootstrap (already run; rarely needed again)
├── dist/                         ← built zips (generated, one per released version)
├── .github/ISSUE_TEMPLATE/       ← bug report / feature request forms
├── CHANGELOG.md, SUPPORT.md, README.md, LICENSE
```

There is no `src/`, no tests directory, and no linter config beyond `.editorconfig`. Don't invent build tooling (webpack, npm scripts, TypeScript, etc.) — this project is intentionally dependency-free vanilla JS.

## How data works

All state (links, folders, tags, favorites, view preference) lives in `chrome.storage.sync` via `store.js`, shared by `popup.js`, `manager.js` and `background.js`. Sync storage is small (~100 KB), so `store.js` is the single place that should read/write it — don't duplicate storage access logic in the UI scripts.

## Editing the extension

- No compile/build step: edit the files in `Chrome Plug-in/my-favorite-links/` directly.
- To see a change: open `chrome://extensions`, enable **Developer mode**, **Load unpacked** → select `Chrome Plug-in/my-favorite-links`, then click **↻ reload** on the card after each edit (and reopen the popup/manager).
- **Never change or remove the `"key"` field in `manifest.json`** — it is what keeps the extension's ID (`pbjnbclfppjfmhgjphdjgjommfhckcmp`) permanent across reloads/updates, which is how users keep their synced links. Treat it like a secret-adjacent constant, not a value to "clean up".
- Keep permissions in `manifest.json` minimal; if you add one, also update the **Permissions** table in `README.md` with a one-line justification.

## Versioning & changelog

Every user-visible change needs:
1. A bump of `"version"` in `Chrome Plug-in/my-favorite-links/manifest.json` (semver).
2. A new `## [x.y.z] - YYYY-MM-DD` section at the top of `CHANGELOG.md` (Keep a Changelog style; this repo uses an `## [Unreleased]` heading above the latest release — move its contents into the new version section rather than leaving them stranded), under `### Added` / `### Changed` / `### Fixed` as appropriate.
3. The compare-link footer at the bottom of `CHANGELOG.md` updated/added for the new version.

Don't bump the version or touch the changelog for internal-only changes (comments, this file, scripts) unless asked.

## Git & GitHub workflow

- Single remote: `origin` → `https://github.com/FrancoisLec/my-favorite-links` (public), default branch `main`. The user's git identity is already configured (Francois Lecompte / lecomptefr@gmail.com) — don't change it.
- `gh` (GitHub CLI) is the tool used for releases and is expected to be authenticated already; don't re-run `gh auth login` unless a script reports it's missing.
- **Releasing** (after bumping the version and updating the changelog as above):
  ```bash
  bash scripts/release.sh "Version x.y.z: short summary"
  ```
  This stages+commits everything, tags `vx.y.z` (skipped if the tag already exists), pushes with `--follow-tags`, builds the zip via `scripts/package.sh`, and creates a GitHub Release whose notes are pulled straight from that version's `CHANGELOG.md` section. Re-running it with no version bump just commits/pushes (no new tag/release) — useful for small fixes between releases.
- `scripts/package.sh` only builds `dist/my-favorite-links-<version>.zip` from the current manifest version; it doesn't touch git.
- `scripts/publish-to-github.sh` is the one-time bootstrap that created the repo, issue templates and first release — the repo already exists, so there's essentially never a reason to run it again.
- Commit directly for routine work in this repo (docs, small fixes) rather than opening a PR, unless the user asks for a PR/branch — this is a solo project with no review process. Still never push or tag without being asked, beyond what `scripts/release.sh` itself does when the user explicitly asks to release.
- Don't create a new remote, rename `origin`, or change the repo visibility.

## Support & privacy framing

The extension's privacy story (nothing leaves the device except Chrome's own sync) is a stated feature in `README.md` and `SUPPORT.md`. If you touch `store.js`, `background.js`, or `manifest.json` permissions in a way that could change what data leaves the browser, call it out explicitly and update those docs — don't let the privacy claim go stale.

For anything Chrome-Web-Store-specific (listing copy, privacy-practices disclosures, screenshots) that isn't already in this repo, ask the user before drafting it from scratch, since it's published externally rather than committed here.
