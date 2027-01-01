# Updating Sun Studio

Select **Sun Studio** at the top left, then **Check now**. New versions also appear in a notification while Studio is idle. **Later** postpones it for 24 hours. **Skip this version** hides the notification for just that release. You can still install a skipped release from the update window.

Studio checks the [official release list](https://github.com/sunnyparihar369/sun-studio/releases) while the app is open, at most once a day automatically. Manual checks and install verification can contact GitHub again. Beta builds can receive newer beta and stable releases. Stable builds only offer stable releases. A commit or a pushed tag alone does not trigger a notification.

The check uses GitHub's public API without an account, project data or analytics ID. GitHub can see the network request. Uncheck **Check GitHub daily** to use manual checks only. Set the process environment variable `SUN_STUDIO_NO_UPDATES=1` before starting Studio to disable all update checks.

## Install a release

1. Save your edits, close other Studio tabs and stop other servers using this installation. Finish exports, research, uploads and sign-in first. Leave enough disk space for a second copy of Studio and its dependencies.
2. Choose **Update now**. Studio verifies the published version, downloads it, prepares dependencies and builds the interface in a separate folder. Leave Studio running during this step. The browser reloads after the local server restarts.
3. Check the installed version in the top-left menu. The updater leaves projects, account files, local settings and downloaded styles in place. Run `npm run setup` if a release adds optional assets or needs a new browser.

Git installations must have a clean tracked checkout on **main** and be able to fast-forward to the official release. Save any edits separately first. ZIP installations compare changed files with the archive for your installed version. A missing release tag, a changed local file or a conflicting new file can prevent installation. Studio leaves those conflicts for you to resolve. A ZIP taken from an unreleased commit may need a fresh release folder.

If preparation fails, the running copy stays in place. If the new server fails its startup check, the helper attempts to restore the old source and dependencies, then restarts the previous version. This recovery covers the install and startup check. Keep your own backup for power loss or problems discovered later. If Studio does not return, check `out/updates/last.json` and `out/updates/restart.log`. Preserve any remaining `out/updates/install-*` backup until recovery is complete.

## Copies from before the updater

Older copies need one manual upgrade to a release that includes this feature. Back up your folder and close Studio first.

- **Git**. Check `git status` and preserve local changes. On an unmodified main branch tracking the official repository, run `git pull --ff-only`, `npm ci` and `npm run setup`. Reopen Studio.
- **ZIP**. Extract a new official release into a separate folder. Keep the old folder. Copy your personal data, including `out/` (except temporary updates), `.env`, local credentials, custom styles, projects and generated media. Preserve any local code separately. Never share those files. Run setup and verify your work before retiring the old copy.

## Publishing updates as a maintainer

Keep the version in `package.json` and the lockfile in sync. Run `npm run check` and the Studio smoke test. Publish a GitHub release with an immutable matching tag such as `v0.1.0-beta.5` on the official main branch. Mark prereleases accordingly. The body of the release supplies the plain-text notes in Studio. Keep old tags available for ZIP comparisons. Retain the ready endpoint's app, ready, version and pid fields for the restart check.
