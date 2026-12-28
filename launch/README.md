# Sun Studio • Follow the Light

https://github.com/user-attachments/assets/2f974fe9-5040-4a7a-ab25-3d70a3be046e

[Download Follow the Light](https://github.com/sunnyparihar369/sun-studio/releases/download/v0.1.0-beta.4/Follow-the-Light.mp4) (56 seconds, 1920 × 1080, 30 fps). The [treatment](PLAN.md) describes the launch cut. It contains an original instrumental score, stereo effects and no narration.

## Open the two new shots

In Sun Studio, choose **New video → Use an existing template → Follow the Light**. Use the original style, preset animation, 30 fps and no new narration. Review the script and board to open the preview. The 16-second template contains the orbit and jellyfish sequences. The longer trailer has its own timeline in `launch/src/Film.jsx`.

Sun Studio compiles each shot in its existing isolated motion worker. The new command `lightStudy(name, phase, warmth)` goes first in a frame. The supported names are `orbit` and `medusa`. Phase and warmth range from 0 to 1. Warmth controls the jellyfish. Both studies adapt to the canvas dimensions. The procedural drawing code lives in `src/cinema/light.mjs`. It loads no scene images.

To retime the colour change, edit the second shot in `launch/build.mjs`. Rebuild from the project root with `node launch/build.mjs`. The script saves the episode and produces clean takes using Sun Studio’s compiled motion tracks and frame painter. The shorter command `node launch/build.mjs template` regenerates only the episode and motion tracks. If a shot program changes, include its new track and preview hashes when sharing the template.

## Rebuild the master in this workspace

Use the project's Node dependencies, a local Chrome installation, FFmpeg and FFprobe on PATH, and Python with NumPy. The local edit assets and licensed audio are separate from the application source. Keep the `out/follow-the-light` folder with this project.

1. Keep the prepared clips in `out/follow-the-light/edit/public`. The four other cuts come from this workspace's earlier Sun Studio renders of ARC 55, The Last Local, Paper Wings and The Long Swim.
2. Keep the original 56-second music WAV and accompanying file together in `out/follow-the-light/score`. The stereo mechanics track is `public/foley/arc55.wav`.
3. Run `node launch/capture.mjs` only if the interface plates need refreshing. It starts an isolated local port and opens the sample in headless Chrome. The walkthrough uses rehearsed text, cursor moves, a typeset service menu and a programmed colour change. No prompt or voice-service request is sent.
4. Render all seven ranges with the same worker used by Sun Studio exports. The following PowerShell commands run from the project root.

```powershell
node launch/prepare.mjs
Push-Location launch
try {
  node ../scripts/render-worker.mjs ../out/follow-the-light/jobs.json
} finally {
  Pop-Location
}
python launch/finish.py
```

The audio pass uses Sun Studio's frame-based mixer and trims the same sections of the ARC 55 mechanics as the picture. For a music or effects revision, run `python launch/finish.py` again without rerendering the video. The conform checks each range's frame count, size and rate before stitching the H.264 streams and encoding stereo AAC.
