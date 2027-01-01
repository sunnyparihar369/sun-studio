# Style Maker

Open **Style Maker** in the style library or **New video**. Paste a supported link or select a local file, then choose **Analyze video**. A reference supplies visual techniques and timing. Write your own story and use your own character designs.

## Inputs

- Select a local MP4, MOV or WebM, or paste a direct public HTTPS link ending in a supported file extension.
- Public YouTube videos, Shorts and Instagram Reels need yt-dlp and an accessible video-only HTTPS stream. Some sites require sign-in or offer only combined streams. In that case use an authorized local file. Studio does not load browser cookies.
- Use a 1 second to 10 minute clip under 256 MB, up to 4K. For a long film choose a representative passage.
- With **Ignore lower subtitles** enabled, the analyzer uses the upper 64% of the picture. This helps with burned-in captions. Turn it off for full-frame art and action near the bottom.

Run `npm run doctor` to check local support. Style Maker uses Python 3.10+, NumPy, FFmpeg and FFprobe. OpenCV enables the bundled rea-video cut detector and optical flow. A simpler frame-difference detector is available without OpenCV. To set up the Python packages in your preferred environment, activate it before running the studio.

```sh
python -m pip install numpy opencv-python-headless yt-dlp
npm run doctor
npm start
```

## Choose what to follow

Check the color samples, shot lengths, light, camera tendency and action. These are estimates. Fast manga panels, flashes and subtitles can add extra cuts. Correct the visual interpretation in **Art direction**. For example, specify thin tapered contours, large eye reactions, two-tone shadows and a short pause before the punchline.

Under **Library cover**, choose a moment from the video. Portrait clips with several distinct frames also offer a multi-panel cover. Choose **Palette only** to save no frames. The cover is only for browsing the library. It has no effect on generation.

**Save style** adds a local entry in **My styles**. **Save & create video** starts a new brief using the reference orientation and approximate runtime. You can change the story, length, animation mode and voice before you start. The 2D code animator is the default for this entry point. Regular animation generation uses your configured agent.

For a new brief, choose one of three timing options.

- **Look only** leaves the story timing independent.
- **Adapt pacing** blends the reference shot lengths with the spoken word counts.
- **Match shots** scales the estimated sequence to your runtime, with frame rounding at cut boundaries. Allow 2–48 shots for Shorts or 2–80 for longer videos, at least 1.6 seconds on average, and half a second for the shortest shot. Voiceover can change the final timing. Review the storyboard.

The director receives per-shot color, light, movement and transition cues for pacing modes. The visual reviewer compares rendered sample brightness and color spread with the reference. Lighting changes are intentional in many films. The numbers are a diagnostic, never a quality score. If the reviewer rejects a shot, the animator can repair that shot using the feedback.

Existing templates keep their original timing. Series and automatic productions use adaptive timing for reference styles. Save your recurring character details in the style notes to carry them into future briefs. You can hide a style from the library while keeping earlier work editable.

## Privacy and storage

The default analysis runs locally. It uses the visual stream only. Remote video hosts receive requests for links. Source clips and temporary contact sheets are removed after analysis. Draft measurements and cover options expire after an hour. Saving a style writes its JSON file and, if selected, one JPG cover to `out/reference-styles/`, outside version control. Back this folder up with your projects. Hiding a style keeps these files available to earlier projects.

Optional visual review sends twelve small frames to the configured agent, which may use external services and credits. Each row samples a short gesture within a detected shot. The agent gets the timing between poses so it can describe acting alongside linework, proportions, shading and staging. The subtitle filter also crops these frames. Leave visual review off for local analysis. Saved descriptions are used when generating new work. Avoid sensitive details.

Use references you have permission to analyze. Style Maker doesn't extract a soundtrack, reconstruct a creator's script or reuse the footage in the exported animation.

## Animation and native rendering

In the shot editor, **Motion checks** reports tracked positions, foot contacts and sudden jumps. For the optional 3D motion import and Bloodshot command-line workflow, see [the animation guide](../CINEMA.md#motion-audit-and-movement-tools).
