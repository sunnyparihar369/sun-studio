# Make a 3D explainer

## Try the examples without an account

Run `npm start` and open **New video → Use an existing template**. Each example runs for eight seconds and includes an editable 3D program. The thumbnail shows a frame from that program.

| Example | Direction | What moves |
| --- | --- | --- |
| Why the small gear turns twice | Engineering cutaway | A 24-tooth driver turns a 12-tooth gear at twice the speed. |
| The narrow passage | Geopolitical atlas | A container ship follows a shipping lane through a schematic channel. |
| One beam, many colors | Science in motion | A beam enters a prism and separates into a spectrum. |
| Growth on growth | Finance at scale | Two coin stacks compare a starting amount with a hypothetical 10% annual return. |
| A lens in layers | Product launch | Lens elements separate along the camera's optical axis. |

Keep **Sun Original**, **Preset animation** and **No new narration**. Choose landscape or portrait, then **Review template script**. Approve the script and storyboard to build the preview. Changing the aspect ratio recompiles the camera and layout from the saved code. The first portrait preview can take longer.

Open **Edit scene → Creative Animator** to inspect or change the program. Check the motion samples and play the result before accepting it. A new narration can change the duration. The studio retimes the program to match.

## Direct a new project

Start with a brief and choose **Animation mode → Creative Animator · 3D & explainers → Explainer direction**. For an object demonstration, choose **Off-screen narration** under **Speaking characters**. This leaves the voiceover available. Choose **Original 3D direction** to work without a specialized guide.

Try a specific brief such as “Show a 24-tooth gear driving a 12-tooth gear. Begin on the tooth contact, pull back to show both axles, and mark each revolution. Explain why the smaller gear spins twice as fast.” Include verified figures, labels and map references in your brief. Review the result for accuracy.

A new brief uses the configured AI agent for scene planning, code generation and visual review. The agent sees a sheet of twelve rendered frames per shot. Sun Studio runs the programs in its isolated drawing environment. Preview and export use the same checked motion data.

## Edit a program

- Use `world('gallery-daylight')` to choose the lighting for the entire shot. Other choices are `stratosphere-noon`, `desert-monument`, `sunlit-concrete`, `sunset-ocean` and `noir-maquette`.
- Use `finish('steel')` before drawing parts. Available finishes are matte, steel, enamel, brass, stone, glass and paper.
- Place a focal point with `subject(x,y,z,radius)` in world space. Add a short screen label with `label('INPUT',.5,.14,22)`. Label coordinates are fractions of the viewport. Keep the bottom 24% free for captions.
- Use `W<H` to change the camera or arrangement for a vertical frame. The layout checks project registered subjects and measure label boxes in both orientations. They can catch overlaps, edge clipping and interference with captions. They cannot detect every cropped mesh or occlusion. Review the full shot.
- The five examples demonstrate `gear`, `vessel`, `beam`, `coinStack` and `ring`. The `fx` object provides deterministic motion functions including `spring`, `stagger`, `smootherstep` and `noise2D`.
- To work with a local solid-color GLB 2.0, run `node scripts/geometry.mjs input.glb new-shot.txt`. Paste the exported program into a 3D shot. Use embedded geometry up to 8 MB and keep the resulting program within the 24,000-character limit. The importer accepts plain meshes and sampled poses without textures or external files.

### Sync motion to speech

Use `wordTime(2, .8)` for the start of the third spoken word, with a fallback of 0.8 seconds. The gear example uses index 6 for “turn” and limits the cue to 26–68% of the shot so the opening and the rotation both have time to play. If you rewrite that line, update the index to match. A changed word clock triggers a fresh compile for programs using this helper, even at the same shot length.

Sun Studio requests [ElevenLabs character alignment](https://elevenlabs.io/docs/api-reference/text-to-speech/convert-with-timestamps) with narrated takes. A custom JSON voice endpoint can return a top-level `words` array alongside the configured audio field. Each entry has numeric `start` and `end` values in seconds. Sun Studio uses the display script for caption text and adjusts timing for voice speed. Missing or incompatible cues leave the fallback timing in effect. Previously cached recordings may have no word timestamps.

## Rebuild locally

Run these commands from the repository root after installing the [studio prerequisites](studio.md).

```sh
node studio/build-explainers.mjs
python scripts/explainer_reel.py --quality 720
```

The first command rebuilds the five bundled templates, their motion files and review images. It checks both layouts before updating the templates. Put personal edits in a separate project before rebuilding. The second command renders the five shots in sequence through Sun Studio and extracts three seconds of each with FFmpeg. The outputs are silent.

- `out/sun-explainers-16x9.mp4` contains the 40-second sequence.
- `out/sun-explainers/highlights.mp4` contains the 15-second edit.

See [third-party credits](../THIRD_PARTY.md#doorlessai-explainer-video) for the selected DoorlessAI modules and guides, pinned revision and license.
