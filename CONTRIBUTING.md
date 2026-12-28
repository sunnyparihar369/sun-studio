# Contributing to Sun Studio

## Bring a shot to the studio

Start with a small change someone can see in the player. Try a new timing curve, a camera move or a clearer transition. For a larger idea, [describe the scene](https://github.com/sunnyparihar369/sun-studio/issues/new?template=scene.yml) first.

1. Use [the sample episode](episodes/sample-petrol-pump.json) for the file structure or [remix an existing shot](CINEMA.md#remix-a-shot). Give each episode and scene a unique ID.
2. Include a short preview or a frame comparison in the pull request. Tell reviewers which template, scene and time to open.
3. Keep figures factual or explicitly hypothetical. Include sources and the rights status of any media. Only commit the example and the motion files it uses. Personal projects and rendered videos stay on your machine.

## Local checks

Use a clean development copy with Node.js 22.14 or later. Run `npm ci`, `npm run setup`, `npm run check` and `npm run smoke`. Set `SUN_STUDIO_TEST_PREVIEW=1` to exercise the local sample approval and preview workflow. This writes a test production to the copy's history. Run `python -m unittest discover -s scripts` to check render caching.

Test changes in both orientations. Check keyboard controls and narrow screens. The optional helper tests can be enabled with `SUN_STUDIO_TEST_EXTRAS=1` when the local tools are installed.

Set `LEMO_OPUSCAR_HOME` to an empty directory to run without downloading any styles, as CI does. To update the style snapshot, review the upstream files and terms at a fixed commit, then run `node scripts/lock-styles.mjs /path/to/lemo-opuscar` on that checkout. Update the pinned credits, run the tests and check all 100 styles in a fresh installation.

- `studio/app.jsx` contains the production workspace.
- `studio/server.mjs` runs the local server, approvals and production tasks.
- `src/` contains the Remotion compositions and shared rendering components.
- `scripts/` contains narration, captioning and export tools.

Preserve compatibility with saved episodes. Explain what changed, include reproduction steps, name the platform you tested and report any skipped checks. Keep real account data, logs, projects and recordings private.
