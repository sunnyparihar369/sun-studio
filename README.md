<p align="center">
  <img src="docs/media/sunny-studio.png" width="100%" alt="Sunny Studio — Open-source, AI-native animation studio. A black cat eyes a ball of red yarn." />
</p>

<p align="center">
  <a href="https://github.com/sunnyparihar369/sunny-studio/archive/refs/heads/main.zip"><strong>Download ZIP</strong></a> &nbsp;·&nbsp;
  <a href="#make-your-first-cut">Quick start</a> &nbsp;·&nbsp;
  <a href="https://github.com/sunnyparihar369/sunny-studio/releases/tag/v0.1.0-beta.1">Launch films</a> &nbsp;·&nbsp;
  <a href="docs/studio.md">Studio guide</a> &nbsp;·&nbsp;
  <a href="#support-sunny">Support Sunny</a>
</p>

**Direct an animated short, explainer or product film from your desktop.** Sunny turns a brief into a script, storyboard and editable timeline. Work with AI agents on individual scenes, bring your own voice service and export an MP4 in landscape or portrait.

## Made in Sunny

| [![A cat running through a rainy city](docs/media/nine-lives.gif)](https://github.com/sunnyparihar369/sunny-studio/releases/download/v0.1.0-beta.1/Nine-Lives.mp4) | [![A luminous jellyfish turning from blue to gold](docs/media/follow-the-light.gif)](https://github.com/sunnyparihar369/sunny-studio/releases/download/v0.1.0-beta.1/Follow-the-Light.mp4) | [![The glass and mechanics of a camera lens separating in 3D](docs/media/arc-55.gif)](https://github.com/sunnyparihar369/sunny-studio/releases/download/v0.1.0-beta.1/ARC-55.mp4) |
| :--- | :--- | :--- |
| **Nine Lives** · 50s<br>A cat, a runaway ball of yarn and nine illustrated worlds.<br>[Watch MP4](https://github.com/sunnyparihar369/sunny-studio/releases/download/v0.1.0-beta.1/Nine-Lives.mp4) · [Explore the rig](src/cinema/gallop.mjs) | **Follow the Light** · 56s<br>Trace a sunrise from orbit to the deep sea.<br>[Watch MP4](https://github.com/sunnyparihar369/sunny-studio/releases/download/v0.1.0-beta.1/Follow-the-Light.mp4) · [Explore the scenes](src/cinema/light.mjs) | **ARC 55** · 10.5s<br>Open an iris and pull a prime lens apart, piece by piece.<br>[Watch MP4](https://github.com/sunnyparihar369/sunny-studio/releases/download/v0.1.0-beta.1/ARC-55.mp4) · [Explore the shot](studio/arc55.shot.txt) |

These films use hand-authored animation programs rendered with Sunny. The repository includes the nine-scene chase, the orbit and jellyfish studies, and the complete ARC 55 shot. The release includes the finished edits with sound.

## Make your first cut

**Try a film without an AI account.** The included templates run locally. The desktop workflow is tested on Windows.

1. Install [Node.js 22.14 or newer](https://nodejs.org/). [Download Sunny Studio](https://github.com/sunnyparihar369/sunny-studio/archive/refs/heads/main.zip) and extract the ZIP.
2. Double-click **Open Sunny Studio.cmd**. The first run downloads dependencies and checks for a browser.
3. Choose **New video → Use an existing template → Nine Lives**. Keep **Sunny Original**, **Preset animation**, **16:9**, **30 fps** and **No new narration**.
4. Review the script and approve the storyboard. Press play, then jump to **Downpour** on the timeline to inspect the rain sequence.

To export an MP4, install Python 3, FFmpeg and FFprobe. Run `npm run doctor` to check your setup, then choose **Approve preview & export**.

<details>
<summary><strong>Install from a terminal</strong></summary>

```sh
git clone https://github.com/sunnyparihar369/sunny-studio.git
cd sunny-studio
npm ci
npm run setup
npm start
```

Open the address printed in the terminal, usually [127.0.0.1:3917](http://127.0.0.1:3917/). Keep the terminal open while working. Press **Ctrl+C** when the server is idle to stop it.

The Windows launcher tries port 3927 if 3917 is busy. Use 3917 for the Instagram callback. You can set `SUNNY_PORT` before starting the server.

</details>

## Inside the studio

![Sunny Studio with the style library, scene player, production team and editable audio and video timeline](docs/studio.png)

| Creative decision | Where to make it |
| --- | --- |
| Turn a brief into a storyboard | In **Agent settings**, connect Codex, Claude Code or OpenCode. Start with a topic, your own script or a research pitch. |
| Change a single shot | Select its timeline clip and direct the edit. Review the preview before exporting. [Animation guide](CINEMA.md) |
| Choose a look | Start with Sunny Original. The films were made with access to 99 additional style guides from the optional [Lemo-Opuscar library](https://github.com/lemomo-ai/lemo-opuscar). [Local setup and credits](docs/studio.md#visual-production-desk) |
| Narrate a film | Add OpenAI, ElevenLabs, Google Cloud, Sarvam, an OpenAI-compatible server or a custom HTTP voice service. [Voice profiles](docs/voice-and-series.md) |
| Produce a series | Reuse settings across episodes. Review each stage in **Manual** or configure **Autopilot** for delivery. [Series guide](docs/voice-and-series.md#make-a-series) |

New AI briefs need a configured provider. Connected tools can send data to their services and incur charges. Check destinations and visibility before enabling automatic publishing.

## Meet the production team

![The twelve Sunny Studio characters, from Director and Researcher to Video Critic and Publisher](docs/media/crew.png)

Choose **12 agents** beside **Production team** to see the cast. The Illustrator handles preset artwork. The Creative Animator programs motion and 3D shots. The Director coordinates revisions across the team.

[Meet the cast](studio/cast.mjs) · [Rebuild the mascots in Blender](design/README.md) · [Try five editable 3D explainers](docs/explainers.md)

## Support Sunny

If you made something with Sunny, [share a clip with the community](https://github.com/sunnyparihar369/sunny-studio/discussions). A short recording and a few words about how you made it can help the next creator.

You can also [contribute a scene](CONTRIBUTING.md), [report a bug](https://github.com/sunnyparihar369/sunny-studio/issues/new/choose) or star the project.

## Build on Sunny

- [Development and tests](CONTRIBUTING.md) · [Report a security issue privately](SECURITY.md)
- [Editor](studio/app.jsx) · [Motion engine](src/motion.mjs) · [Renderer](scripts/render_episode.py) · [Example projects](episodes)
- [MIT license](LICENSE) for original Sunny Studio code. Remotion and other dependencies have their own [terms and credits](THIRD_PARTY.md).

Keep your credentials, recordings and production history private. Back up personal projects with their generated media before moving an installation.
