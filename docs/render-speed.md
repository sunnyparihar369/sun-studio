# Render speed and frame review

Sun Studio probes the actual WebGL2 renderer for spatial shots and checks for floating-point render targets. It tries the installed Chrome or Edge browser for accelerated exports. A missing device, a software-only device or a failed accelerated render sends unfinished shots through SwiftShader. The review worker uses the same GPU preference. Regular 2D compositions retain their existing path.

## Use the controls

- **Frame notes** — Pause an unlocked programmed shot. Focus the timeline and use Shift + Left or Right to step one frame. Click the pencil beside the playback controls, circle the issue, write a correction and choose **Preview correction**. The animation agent gets the marked shot artwork, scene number, shot-relative frame and time, marked bounds and note. Review the result before accepting it. The request uses your configured agent and may incur provider charges. Marks stay outside the film. They refer to the animation canvas, excluding separate captions and transitions.
- **Pixel checks** — Review the motion replay for flashes or brief local changes. The exporter also decodes the finished video at its original frame rate, reduces the picture to 160 × 90 or 90 × 160, and compares each frame with both neighbours. Known scene boundaries and declared camera cuts are skipped. Click a flagged frame above the timeline to inspect it. The report at `out/<episode>/<format>/continuity.json` contains up to 100 candidates. These can include intentional flashes. Small defects or problems lasting several frames may escape this check. Keep using the rig and pose checks.
- **GPU controls** — Rendering defaults to `--gpu auto`. Use `--gpu cpu --force` for a software reference. Hardware H.264 encoding is opt-in with `--encoder auto`. The exporter tries a real encode at the requested resolution before selecting NVENC, AMF, Quick Sync or VideoToolbox. A failed hardware pipeline retries the format with software H.264. The default remains `--encoder cpu`. Set process variables `SUN_STUDIO_GPU` and `SUN_STUDIO_ENCODER` before starting the local server for the same choices in Studio.
- **Cache** — Unchanged shots can be reused by default. Use `--force` for benchmark runs and after changing devices or drivers. Exporting a different quality level changes the cache key.

## Choose a renderer

The editor uses **auto** by default. It draws eligible 3D shots with the same WebGL stage used in previews and eligible 2D shots with Canvas in Chromium. It streams captured frames to FFmpeg. Only opaque, clean, hard-cut film shots with exact frame counts, no captions and no title overlay qualify. Remotion composites other shots, including transitions and text. A direct rendering error also retries with Remotion. All routes preserve the requested frame rate, dimensions and sample count.

Use these options with `python scripts/render_episode.py path/to/episode.json`.

| Option | Effect |
| --- | --- |
| `--backend remotion` | Use the previous compositor throughout. Choose this when matching an earlier look exactly. |
| `--backend native` | Render eligible 2D tracks with the installed native Skia canvas and send raw RGBA pixels directly to FFmpeg. Eligible 3D shots still use WebGL. Check text, gradients, compositing and grain on the target machine. |
| `--tune` | Force a fresh render and time 1, 2 and 4 browser workers where RAM and available CPU cores permit. Choose the lowest count within 5% of the best measured throughput. This run includes calibration time. |
| `--concurrency 1` | Fix the count for repeatable comparisons. Direct rendering supports up to four browser workers and native 2D uses one drawing surface. Omit the flag to use automatic scheduling. |

For the editor, set `SUN_STUDIO_BACKEND` to `auto`, `remotion` or `native` before launch. Tuning records are local to `out/render-tuning` and keyed by renderer revision, browser, GPU, available cores, installed RAM, resolution, motion quality and shot type. Available memory limits the count at render time. Short shots avoid starting extra cold browser tabs. The conservative starting point for direct rendering is one worker until calibration.

### What stays warm

Studio keeps a private export process for 90 seconds after use and a review process for 60 seconds. Only the local Studio parent can submit jobs over their child-process pipes. There is no shared web service. The exporter reuses a compiled bundle and browser within a session. Direct WebGL shots reuse the player and shaders in the same project. Review pages are isolated and each generated program still executes inside its own short-lived QuickJS worker. Changes to source and dependency files invalidate idle workers. CLI calls outside the Studio session run in a fresh process.

Identical rows in adjacent frames share geometry. Held drawings can reuse pixels when the neighbouring poses permit it. The 3D lens still runs every sample. A changed duration or chapter elsewhere in the timeline no longer invalidates an independent opaque film cut. Shots showing timeline-dependent overlays or backgrounds retain the timeline as a dependency. Identical independent shots render once per export. FFmpeg decodes the final MP4 once for the contact sheet, full-size scene stills and continuity report, with separate passes as a fallback.

## Import a character

Use a trusted, self-contained binary glTF 2.0 model you have permission to use. Keep it below 24 MiB with embedded PNG or JPEG textures. Export without external files or required mesh compression. The current importer supports animation clips, independent skeletons and indexed morph targets. It does not retarget motion across characters.

```sh
node scripts/import-model.mjs path/to/character.glb
```

The command lists the model ID, clip indices and morph targets. It stores the GLB under `public/models/`, which Git ignores. Back up these files with the project. Paste the returned ID in the spatial shot source or supply it and the clip index to the animator.

```js
camera(0, 1.4, 4, 0, 1, 0, 40);
begin(0, 0, 0, 0, 0, 0, 1);
model("replace-with-the-64-character-id", 0, seconds);
end();
```

The arguments are ID, clip index, absolute clip time in seconds and optional morph weights such as `[0.2, 0.8]`. Use clip -1 for the bind pose. Clip playback loops. Weights override corresponding targets on meshes that have them. Up to four instances per frame and four distinct models per shot are supported. The same asset is parsed once per loaded player, then each instance gets its own skeleton. Skinned and morphing meshes bypass static bounds culling. Static primitive batches use updated bounds, repeated lathe profiles share geometry, and unchanged custom meshes skip normal and position updates.

## Optional FFrames scenes

Use a trusted, locally compiled [FFrames video executable](https://github.com/dmtrKovalenko/fframes/blob/main/fframes/src/renderer/cli.rs) exposing the project's `render --output` CLI. A program supplied here runs with your local permissions. Only the local command line selects it. No project JSON or agent output can opt into executable launch.

```sh
python scripts/render_episode.py episodes/my-cut.json --format 16x9 --fframes "intro=path/to/intro.exe"
```

The executable renders one authored scene to MP4. Match the shot duration and aspect ratio. Studio checks duration, fits and pads to the target dimensions, normalizes the frame rate, verifies the frame count and uses Studio audio. The output has a `-native` suffix. This adapter does not translate existing JS shots to Rust. Without a compatible binary, render in the original tool and supply `--plate intro=path/to/intro.mp4`. The adapter has a mock CLI test. A real FFrames binary still needs an end-to-end run.

## Measurements on one Windows laptop

The Last Train proof is a silent three-second shot at 30 fps with draft 4× sampling on AMD Radeon integrated graphics using Direct3D 11. The updated 480p figures are medians of five complete exports each, including MP4 assembly and review. The older figures and the 1080p tests are individual runs. Timings exclude authoring, AI, narration and downloads.

| Run | Resolution | Elapsed |
| --- | --- | ---: |
| Original forced SwiftShader | 854 × 480 | 118.30 s |
| Previous GPU renderer with pixel checks | 854 × 480 | 26.82 s |
| Auto, fresh process | 854 × 480 | 9.39 s |
| Auto, warm process, forced redraw | 854 × 480 | 6.00 s |
| Auto, unchanged scene reused | 854 × 480 | 1.01 s |
| Previous GPU renderer | 1920 × 1080 | 35.92 s |
| Direct WebGL | 1920 × 1080 | 20.56 s |

The compatibility export matched the previous GPU version on all 90 frames in the 480p test. FFmpeg measured mean SSIM of 0.9741 at 480p and 0.9836 at 1080p for the new WebGL capture against the previous GPU versions. Direct capture and native drawing can produce different anti-aliasing, compression and texture. Inspect fast edges, lettering, grain and dark gradients. SSIM alone cannot judge animation quality.

A five-second Nine Lives shot at 480p took about 22.9 s through Remotion, 6.1 s with direct Canvas and 5.5 s with native Skia, measured inside the export script. Different font engines and paper texture sampling led to visible fine-detail differences. Native 2D remains opt-in. A separate one-minute test mixed WebGL, Skia, captions and ten repeated shots. All 1,800 frames and 13 full-size stills were verified. The repeated shots are useful for testing the cache and do not predict export times for a minute of unique animation.

## Benchmark your own work

Use an existing local episode or first run `node studio/cinema-smoke.mjs` to generate the proof. The benchmark assigns a fresh ID, uses the same worker connection as the editor, and keeps the original project's outputs intact. Each repetition runs a cold export, a forced redraw in the same worker and an unchanged re-export. A cold worker can still benefit from OS file caches.

```sh
npm run benchmark -- out/sun-cinema-proof/episode.json --repeat 5
npm run benchmark -- path/to/episode.json --format both --backend native --repeat 5
python scripts/render_episode.py out/sun-cinema-proof/episode.json --tune
```

The benchmark prints the location of `benchmark.json`. Compare like-for-like quality, resolution, frame rate and content. Each normal export also writes `out/<episode>/<format>/profile.json`, including cache hits, shared shots, preparation, rendering, stitching, audio mastering and review times. On a cache miss, the worker records startup, first frame and available draw, capture and frame latency statistics in milliseconds. Capture includes the GPU wait. Per-frame samples can overlap across workers. The peak memory figure is for the Node worker process over its lifetime. It excludes separate Chrome and FFmpeg processes and GPU memory.

Run `npm run check` and `python -m unittest discover -s scripts -p test_render_episode.py` for automated regressions. Run `node studio/acceleration-smoke.mjs` for a synthetic skinned mesh, clip and frame markup check. No provider credentials are required.
