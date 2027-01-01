# Procedural animation in Sun Studio

## Motion quality

Choose **Motion sampling** in New video or next to **Approve preview & export** on a saved programmed scene. Live keeps the original single sample. Draft uses 4 samples, Production uses 8, Cinematic uses 16 and Ultra uses 24. Test a short shot in Draft before committing a long episode. Playback always uses one sample. Additional samples increase local render time and require no model calls.

For a scripted export, set `renderMode` to `live`, `draft`, `production`, `cinematic` or `ultra` in the episode JSON. An individual scene can override the project with `motionCode.renderMode`. Use `scripts/render_episode.py` for these project settings. The per-scene cache includes the effective mode, cut boundaries and animation track. Review notes and unused modes on other scenes leave it intact.

The renderer samples compatible poses between stored frames. Call `shotCut()` on the first frame of a hard cut. It will hold at that boundary. A changing command layout can also cause a hold. Layout text and subtitles outside the drawing track stay sharp. This applies to program tracks. Native plates, conventional charts and imported recordings keep their existing rendering paths.

### A 3D shot

Load [Last train](studio/night-platform.shot.txt) in a 3D scene using **Load shot source** and set a three-second duration. The example follows a runner past train windows on a wet platform. Here is a smaller setup for a walking character.

```js
const p = perform('walk', seconds, {z: -2, yaw: .3});
camera(p.x + 1.1, 1.2, p.z + 3.7, p.x, 1, p.z, 39);
world('noir-maquette');
film({aperture: .025, shutter: .5, exposure: 1.1, bloom: .16, warmth: .18});
spotlight(1, 3, 2, 0, 0, 0, '#ffca80', 34, .54, .3);
weather('rain', .26, 1.2);
finish('rainstone');
shape('box', 0, -.1, 0, 20, .2, 30, '#415874');
finish('matte');
actor({...p, ...expression('concern', .8), castId: 'traveler', shirt: '#bd3732'});
```

The camera focuses on its target by default. Set `film({focus: 4})` for an explicit distance in metres. Aperture controls the sampling radius in metres, from 0 to 0.15. Shutter controls the exposure fraction from 0 to 1. Both require multiple samples. Other film controls include exposure, contrast, warmth, grain and bloom. Film and volumetric lights require WebGL 2 with floating-point render targets.

Use one `spotlight(x,y,z,tx,ty,tz,color,power,halfAngle,mist)` outside groups. It casts a shadow and scatters light along the visible view ray. Set mist to zero to disable scattering. For weather, use rain, snow or dust, followed by density from 0 to 1 and wind from −12 to 12. Brushed metal, wet stone and cloth use the finish names `brushed`, `rainstone` and `linen`.

### Characters and review

- Use `perform(move, seconds, options)` for idle, walk, run, jump, crouch, wave or reach. Options include x, y, z, yaw, scale and tempo. Walking and running move the character forward. Adding extra translation can slide planted feet. For a custom gait, set leftPlant or rightPlant only through stationary contacts.
- Reuse a named 3D actor's `castId` across shots. The first stored look supplies scale, colors, hairstyle and glasses on later appearances. Use a distinct ID for an intentional costume change. Expressions include neutral, concern, joy, focus, surprise and sad.
- Use leftWrist and rightWrist for flex, Roll for forearm rotation, Grip for closure or Curl for five individual digits in thumb-first order. Prefix each control with left or right. The secondary parameter animates hair and clothing. The shared `settle(elapsed, frequency, damping)` helper supplies decaying follow-through.
- For 2D side views use `profile(perform('run', seconds), [80, 455], 180, 1)`. Draw through its hip, shoulder, head and each side's ankle, knee, elbow and wrist. The final arguments are pixels per metre and direction (1 or −1). Use the existing rig2D hand controls for detailed poses.
- Open **Animation review and source** for the contact sheet, joint diagnostics and a looping action replay. Newly planned shots get up to 0.8 seconds of continuous motion around the first flagged frame or the planned action. FFmpeg generates the muted replay. The automated reviewer receives stills and measurements. Inspect the video yourself for subtle timing problems. Collision notes check joint centers against boxes, rounded boxes, spheres and selected body parts. They are approximate.
- Extra revisions are opt-in. By default, generation stops after three attempts. With the option on, the limit is six attempts, or nine for physical action. Passing the review ends the loop early. Additional generation and inspection calls can consume model credits.

### Offline checks

```sh
node studio/cinema-smoke.mjs draft
node studio/sampling-smoke.mjs
python scripts/render_episode.py out/sun-cinema-proof/episode.json --format 16x9 --concurrency 1
```

The first command compiles the shot and checks contact. The second measures a 480 × 270 frame in all modes and checks reproducibility after seeking. The last command exports the silent 480p clip. Run it again to check reuse.

In **New video**, choose **Use an existing template**, **Sun Original** and **Preset animation**. Leave narration off to try the demos without model calls. Review the script and storyboard, then play the shot on the timeline. Choosing Creative Animator during setup asks a configured agent for a fresh shot.

| Template | Duration | Techniques |
| --- | --- | --- |
| [Nine Lives](nine-lives/README.md) | 40 s | Follow one cat through nine illustration styles. Study the footfalls in the rooftop, branch and rain sequences. |
| [Follow the Light](launch/README.md) | 16 s | Travel from orbit to a jellyfish. Adjust the timing of the change from blue to gold. |
| ARC 55 | 10.5 s | Cut between the opening iris, a focus pull, the separated optical assembly and the final product view. Includes original mechanical sound effects. |
| Crossing blades | 10 s | Two original fencers, three contacts, hand and weapon motion, reactive lighting and particles |
| Slipstream | 10 s | Two procedural coupes, lane changes, distance-driven wheels and camera cuts |
| Below the blue | 15 s | Procedural whale surfaces, two swimming cycles, a moving camera and suspended particles |

The first two templates contain the story sequences from the [launch films](https://github.com/sunnyparihar369/sun-studio/releases/tag/v0.1.0-beta.4). Their finished edits also include a product walkthrough or reveal and a soundtrack.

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

### Pose an arm in a 2D shot

Use `rig2D.arm` to hold a point near the knuckles on a moving object. Pass the shoulder, the desired contact and a point on the side where the elbow should bend. The helper returns coordinates for your drawing code. This example follows a moving handle.

```js
const handle = rig2D.point([275,340], [34,0], t * 2)
const arm = rig2D.arm([150,285], handle, [80,410], {
  upper: 105, lower: 95, palm: 22, preset: 'grip', flex: 0.12
})
rig2D.check(arm, [{a:[130,188], radius:50, name:'head'}], {radii:[17,13,10]})
line(...arm.shoulder, ...arm.elbow, 34, '#c64834')
line(...arm.elbow, ...arm.wrist, 26, '#e48e55')
line(...arm.wrist, ...arm.contact, 20, '#e48e55')
circle(...handle, 13, '#132436')
```

- Angles are in radians. `arm.angle` rotates downward-facing hand artwork clockwise. `flex` bends the wrist relative to the forearm. `wristRange`, `elbowRange` and `shoulderRange` take a minimum and maximum. Elbow flex starts at zero for a straight arm. Shoulder angles are measured from the positive x axis relative to `turn`.
- Use `upperDepth` and `lowerDepth` for segments angled toward or away from the camera. Each value is the distance along the depth axis in drawing units. Keep its magnitude below the corresponding bone length.
- Choose `rest`, `drape`, `open`, `pinch` or `grip`. The pose includes five curl values in `arm.hand.curl`, thumb first. `closure` adds curl. Use `rig2D.hand('pinch')` for a hand alone. Finger offsets use a 25-unit palm.
- `rig2D.point(origin, offset, rotation, scale, side)` rotates and scales a local attachment. Use side −1 to mirror its x offset. Set `palm:0` for a wrist target.
- `rig2D.issues(arm, obstacles, options)` lists clamped joints, missed targets and unwanted overlaps. `rig2D.check` throws on those issues so the worker reports the affected frame. Supply disks with `a` and `radius`, or capsules with both endpoints `a` and `b`. The three radii cover upper arm, forearm and palm. Limit a check to selected segments with `parts:['forearm','palm']`. Include only obstacles in the same depth layer. Review finger placement and intentional overlaps at the final camera angle.

### Review the result

Each shot is compiled in a disposable worker. Every frame is validated. The worker samples frames again to check seeking and chooses twelve review times including nearby motion changes. Long holds are diagnostic. Intentional pauses can be valid. Inspect playback for contact, timing and framing.

To regenerate the fencers, coupes and whale, run `node studio/build-examples.mjs` after setup with a WebGL-capable browser. This updates the corresponding episode JSON, preview tracks and the showcase entries in .gitignore. Legacy cinema sheets are excluded from new template selection and exports.

### ARC 55

Open **ARC 55 | Sun Optics** with preset animation and no new narration to play the original timed cut. The demo keeps its captions hidden until you add a voice. If you change its duration or cut points, retime or replace the mechanical effects to fit the new cut.

The [shot program](studio/arc55.shot.txt) controls the camera, aperture, focus travel, separation, lighting and title. The [3D model](src/optics.mjs) builds the barrel, coatings, engraved markings and iris from geometry and procedural shading. Its scale and optical surfaces are illustrative. The markings are drawn locally. The light reflections follow the viewing angle. No photographs are used.

In a 3D shot, call `cineLens(focus, iris, separation, sweep, amber, lockup)` once per frame. Use 0 to 1 for each control except the light sweep, which accepts −2 to 2. The default title opacity is zero. Apply transforms with `begin()` and `end()`. The front faces +Z. Allow enough room for the 2.5-unit body to expand to about 9 units along its axis. The model includes its own seamless background.

Run `node studio/build-arc55.mjs` to regenerate the template, its [sound effects](studio/optics-foley.mjs), motion track and review sheet. For the portrait camera, add `--portrait`. Render the matching project with `python scripts/render_episode.py out/arc55/16x9.json --format 16x9` or `python scripts/render_episode.py out/arc55/9x16.json --format 9x16`. Rendering depends on WebGL performance.

## Export checks

Select 480p for quick tests, 720p or 1080p for standard exports, or 2160p where resources allow. Use `python scripts/benchmark.py` to exercise the two-scene cold render, warm cache, audio change and single visual edit. It creates local test output under `out/sun-export-check` and checks stream durations. It makes no paid API requests.

## Motion audit and movement tools

The animation worker checks positions for each frame before playback. In a custom program, call `watchPoint("foot",x,y,z,planted)` with a unique name and real ground coordinates. Use pixels for 2D, world units for 3D and a boolean contact flag. Call `shotCut()` only on the first frame following a deliberate edit inside a shot. A sliding explicitly held anchor triggers a correction. Abrupt jumps, single-frame snaps and unreachable foot targets appear as review notes. The checks use tracked positions, so they cannot infer every contact in a custom mesh.

- `cinema.hinge(root,target,upper,lower,bendSign)` gives a 2D joint, reachable tip and reachability flag. Supply coordinate pairs.
- `cinema.bounce(height,seconds,restitution,gravity)` evaluates repeated ballistic rebounds directly from time.
- `cinema.lens(target,mm,height,azimuth,elevation)` replaces the 3D camera call. Supply a 3D target, 12–96 mm focal length, frame height at the target and angles in radians.
- `cinema.lightRig(angle,power,ratio,warm,cool)` adds three directional lights. Use a key-to-fill ratio of at least one and hex colors.

### Import a movement

Run `node scripts/capture.mjs input.bvh out/performance.txt 18` on your own Y-up capture. Import the resulting text with **Load shot source** on a spatial scene. Match the duration in the first comment and review the movement. This produces an articulated skeleton study with interpolated joint positions. It does not automatically retarget a fully skinned character. Reduce the sample count if the shot exceeds the program size limit.

### Optional native scene renders

For a trusted local [Bloodshot](https://github.com/anomalyco/bloodshot/tree/dev) installation, put the CLI on PATH or set `BLOODSHOT_CLI` to its executable. Supply a local project JSON for each replacement scene using `--bloodshot sceneID=project.json`. Projects can launch native tools. Only run projects you trust, from the command line. No web request or generated shot can choose an executable or a native project.

```sh
python scripts/render_episode.py episodes/studio-nine-lives.json --format 16x9 --bloodshot life2=out/rooftop.json
python scripts/render_episode.py episodes/studio-nine-lives.json --format 16x9 --plate life2=out/rooftop.mp4
```

The second command accepts a pre-rendered MP4 or MOV without a Bloodshot installation. Here the scene is 100 frames at 30 fps. Match its duration, include all desired visual layers and prepare a project for that aspect ratio. The replacement is the entire picture, including any captions you need. Sun Studio retains its original audio mix and writes a separate `-native.mp4` and review grid. Native substitutions are export-only. They do not change the normal preview or enter Publisher automatically. Bloodshot's Windows support is experimental.

## Experimental geometry import

Run `node scripts/geometry.mjs input.glb new-shot.txt 8` on a small GLB 2.0 assembly you made. Then open a 3D shot and choose **Load shot source**. The converter uses solid material colors and embeds mesh commands directly. It samples the first animation at eight poses by default, accepts 2–30 samples and interpolates vertex positions. Static objects get a turntable camera view. This approximates motion and does not preserve a live rig.

Supply plain, embedded data without image textures or required extensions. The limits are 8 MiB of input, 1,500 triangles, 24,000 output characters and the normal per-shot memory budget. Complex models generally need simplification. The importer is independent of external modeling tools. Its fixture tests use a synthetic GLB. Actual Sculta and BoneDry exports still need separate testing.
