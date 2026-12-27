# Procedural animation in Sunny Studio

In **New video**, choose **Use an existing template**, **Sunny Original** and **Preset animation**. Leave narration off to try the demos without model calls. Review the script and storyboard, then play the shot on the timeline. Choosing Creative Animator during setup asks a configured agent for a fresh shot.

| Template | Duration | Techniques |
| --- | --- | --- |
| [Nine Lives](nine-lives/README.md) | 40 s | Follow one cat through nine illustration styles. Study the footfalls in the rooftop, branch and rain sequences. |
| [Follow the Light](launch/README.md) | 16 s | Travel from orbit to a jellyfish. Adjust the timing of the change from blue to gold. |
| ARC 55 | 10.5 s | Cut between the opening iris, a focus pull, the separated optical assembly and the final product view. Includes original mechanical sound effects. |
| Crossing blades | 10 s | Two original fencers, three contacts, hand and weapon motion, reactive lighting and particles |
| Slipstream | 10 s | Two procedural coupes, lane changes, distance-driven wheels and camera cuts |
| Below the blue | 15 s | Procedural whale surfaces, two swimming cycles, a moving camera and suspended particles |

The first two templates contain the story sequences from the [launch films](https://github.com/sunnyparihar369/sunny-studio/releases/tag/v0.1.0-beta.1). Their finished edits also include a product walkthrough or reveal and a soundtrack.

The programs use QuickJS, with validated Three.js commands for spatial shots. The included PNGs are review sheets and thumbnails. The animation is in the compressed command tracks. No external image or image generation service is needed.

## Directing a sequence

Choose **Creative Animator** in the existing studio and give the director a subject, a visible change and the detail the camera should reveal. For example, “Start beside the leading car at wheel height. Let the red car pull even at the third bridge support. Keep both cars in view until the red one clears the turn.” You can mix different approaches in one brief.

The director uses the approved script, the art direction, the previous cut and available word timings. It chooses a visual approach for each shot. The animator receives the resulting plan before writing code. The reviewer checks the actual render against that plan and can request a correction. Feedback from an approved take can guide its next revision. No template sets a minimum score or a maximum level of detail.

| Approach | What to specify | Tools available in shot code |
| --- | --- | --- |
| Fight choreography | Distinct poses, weight transfer, contact and recovery | `cinema.strike()` gives signed time, load, reach, recoil and impact response. |
| Racing | Travel direction, a landmark, the order of the cars and when the pass happens | `cinema.pass()` returns travel distances, lateral position, gap, heading and lean. |
| Documentary | Location, supplied evidence, an observable cause and its result | `cinema.rail(points,t)` follows a smooth 2D or 3D path. Use a separate path for the camera target. |
| Underwater | Scale, current, depth, the timing of a stroke and a glide | `cinema.swim()` controls stroke phase. `cinema.current(point,flow,seed)` moves particles with the water. |
| Product | A specific feature, its mechanical axis and the detail that shows it working | `cinema.separate(index,count)` coordinates moving parts. In 3D, `lathe([radius,y,...],color)` turns a profile around the Y axis. |

Other subjects use general direction. Keep real-world claims in the brief grounded in sources you trust. The visual reviewer cannot fact-check a documentary from rendered frames.

The variable `moment` gives the planned event time from 0 to 1. If the director picked a word and its timing is available, the event follows that word. Otherwise it follows the planned fraction of the shot. A manually loaded standalone program without a plan uses 0.5. In 3D, `atmosphere(color,density)` adds distance haze. Use a density between 0 and 0.25.

For physical 3D action, a static set with only light or camera movement triggers a rewrite. Deliberate observations of still objects remain valid. This check detects whether any geometry changed. The reviewer still has to judge whether the intended subject moved convincingly. A changed render clears the current review status until you inspect it.

Run `node studio/direction-smoke.mjs` for an offline check of the five approaches, contact sheets and mobile review panel. The fixtures supply scripted agent replies and use the real animation worker and WebGL renderer. They test the workflow only.

## Remix a shot

Select a scene in the timeline and open **Animation review and source** in its editor. Save the source as text, edit the program or load a shared shot of the same dimension. Choose **Preview code edit**, review the moving result and accept or discard the revision. Programs can be up to 24,000 characters. Review unfamiliar source before using it. Do not include credentials or private content in shared code.

The built-in motion helpers include `keys` for pose curves, `beat` for eased progress, `wheel` for rolling distance, `arc` for ballistic paths and `plant` for a world-space foot target. Spatial programs also have `coupe`, `fencer`, `segment` and `whale`. See [example programs](studio/showcase.mjs), [motion helpers](studio/motion-tools.mjs) and [geometry](studio/motion-library.mjs).

Each shot is compiled in a disposable worker. Every frame is validated. The worker samples frames again to check seeking and chooses twelve review times including nearby motion changes. Long holds are diagnostic. Intentional pauses can be valid. Inspect playback for contact, timing and framing.

To regenerate the fencers, coupes and whale, run `node studio/build-examples.mjs` after setup with a WebGL-capable browser. This updates the corresponding episode JSON, preview tracks and the showcase entries in .gitignore. Legacy cinema sheets are excluded from new template selection and exports.

### ARC 55

Open **ARC 55 | Sunny Optics** with preset animation and no new narration to play the original timed cut. The demo keeps its captions hidden until you add a voice. If you change its duration or cut points, retime or replace the mechanical effects to fit the new cut.

The [shot program](studio/arc55.shot.txt) controls the camera, aperture, focus travel, separation, lighting and title. The [3D model](src/optics.mjs) builds the barrel, coatings, engraved markings and iris from geometry and procedural shading. Its scale and optical surfaces are illustrative. The markings are drawn locally. The light reflections follow the viewing angle. No photographs are used.

In a 3D shot, call `cineLens(focus, iris, separation, sweep, amber, lockup)` once per frame. Use 0 to 1 for each control except the light sweep, which accepts −2 to 2. The default title opacity is zero. Apply transforms with `begin()` and `end()`. The front faces +Z. Allow enough room for the 2.5-unit body to expand to about 9 units along its axis. The model includes its own seamless background.

Run `node studio/build-arc55.mjs` to regenerate the template, its [sound effects](studio/optics-foley.mjs), motion track and review sheet. For the portrait camera, add `--portrait`. Render the matching project with `python scripts/render_episode.py out/arc55/16x9.json --format 16x9` or `python scripts/render_episode.py out/arc55/9x16.json --format 9x16`. Rendering depends on WebGL performance.

## Export checks

Select 480p for quick tests, 720p or 1080p for standard exports, or 2160p where resources allow. Use `python scripts/benchmark.py` to exercise the two-scene cold render, warm cache, audio change and single visual edit. It creates local test output under `out/sunny-export-check` and checks stream durations. It makes no paid API requests.

## Experimental geometry import

Run `node scripts/geometry.mjs input.glb new-shot.txt 8` on a small GLB 2.0 assembly you made. Then open a 3D shot and choose **Load shot source**. The converter uses solid material colors and embeds mesh commands directly. It samples the first animation at eight poses by default, accepts 2–30 samples and interpolates vertex positions. Static objects get a turntable camera view. This approximates motion and does not preserve a live rig.

Supply plain, embedded data without image textures or required extensions. The limits are 8 MiB of input, 1,500 triangles, 24,000 output characters and the normal per-shot memory budget. Complex models generally need simplification. The importer is independent of external modeling tools. Its fixture tests use a synthetic GLB. Actual Sculta and BoneDry exports still need separate testing.
