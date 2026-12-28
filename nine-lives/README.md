# Nine Lives

[Read the production treatment](TREATMENT.md) and [credits](CREDITS).

## Watch

https://github.com/user-attachments/assets/ad37062f-315a-45ce-8ecd-3ff4cd5bb39e

[Download Nine Lives](https://github.com/sunnyparihar369/sun-studio/releases/download/v0.1.0-beta.4/Nine-Lives.mp4) (50 seconds, 1920 × 1080, 30 fps). The release uses the revised running animation.

The rooftop, branch and street runs use `src/cinema/gallop.mjs`. A full rebuild uses the updated gait and writes the standard filenames `Sun-Studio-Nine-Lives.mp4` and `Sun-Studio-Nine-Lives-share.mp4`. Keep a copy of those files before rebuilding if you want to retain the earlier cut.

## Open in Sun Studio

Choose **New video → Use an existing template → Nine Lives**. Keep Sun Original, preset animation, landscape and 30 fps. Review the script and storyboard. The nine-scene, 40-second story is stored in `episodes/studio-nine-lives.json`. The short script lines describe the action for the editor. The film is wordless. If Sun Studio was open before the template existed, restart the server to reload the catalogue.

The final 10-second reveal and soundtrack are part of the launch edit. The master contains an animated pullback to the actual player and timeline, followed by kinetic typography, a new grid of nine cat portraits and the Sun Studio mark. The style count comes from this installation and includes Sun Original. Portrait preview of these wide shots preserves the full landscape frame with letterboxing.

## Edit or rebuild

Sun Studio compiles `nineLives(chapter, phase)` into a motion track. Chapter is 1–9, phase runs from 0 to 1. See `src/cinema/nine.mjs` for the hand-authored character rig and chapter drawings. The three-column proof sheets can be regenerated with `node nine-lives/proof.mjs 1 2 3`, then 4 5 6 or 7 8 9.

Keep the original Sound WAV and companion file together under `out/nine-lives/score`. They are production inputs stored outside the source tree. The full rebuild needs Sun Studio's dependencies, the installed style library, a local browser, FFmpeg, FFprobe, Python with NumPy and the Windows fonts listed in CREDITS. The script uses local port 3986 to open the new project, then closes its own capture process. No upload or online model call is part of the build.

From the project root run `sh nine-lives/build.sh` in Git Bash, or use PowerShell with these commands in order.

```powershell
node nine-lives/build.mjs
node nine-lives/desk.mjs
node nine-lives/reveal.mjs
python nine-lives/finish.py
```

For a local revision to a specific chapter, `node nine-lives/build.mjs 7 template` renders the rain sequence and refreshes the episode using the other eight saved shot records. The full launch edit reads only the new project’s reels. Changing the timing also requires adjusting the cue frames in `finish.py`.
