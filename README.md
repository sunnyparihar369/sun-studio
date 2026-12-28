<p align="center">
  <img src="docs/media/sunny-studio.png" width="100%" alt="Sunny Studio — Open-source, AI-native animation studio. A black cat eyes a ball of red yarn." />
</p>

<p align="center">
  <a href="https://github.com/sunnyparihar369/sunny-studio/archive/refs/heads/main.zip"><strong>Download ZIP</strong></a> &nbsp;·&nbsp;
  <a href="#set-up-with-a-coding-agent">Set up with AI</a> &nbsp;·&nbsp;
  <a href="#make-your-first-cut">Quick start</a> &nbsp;·&nbsp;
  <a href="#made-in-sunny">Watch trailers</a> &nbsp;·&nbsp;
  <a href="docs/studio.md">Studio guide</a> &nbsp;·&nbsp;
  <a href="https://buymeacoffee.com/sunnyparihar369">☕ Buy me a coffee</a>
</p>

**Direct an animated short, explainer or product film from your desktop.** Sunny turns a brief into a script, storyboard and editable timeline. Work with AI agents on individual scenes, bring your own voice service and export an MP4 in landscape or portrait.

## Made in Sunny

### Nine Lives

A black cat chases a ball of yarn through nine illustrated worlds. **50 seconds** · [Remix the chase](nine-lives/README.md) · [Cat rig](src/cinema/gallop.mjs)

https://github.com/user-attachments/assets/2b1ca201-b9fc-46e3-99a2-cca0fed7c0d6

### Follow the Light

Follow a sunrise from orbit to the deep sea. **56 seconds** · [Remix the shots](launch/README.md) · [Scene code](src/cinema/light.mjs)

https://github.com/user-attachments/assets/bb9bd088-352e-4198-ab6f-1a44e858a645

Both trailers use hand-authored animation programs rendered with Sunny. The templates include the nine-scene chase, the orbit and the jellyfish. The [1080p downloads](https://github.com/sunnyparihar369/sunny-studio/releases/tag/v0.1.0-beta.1) include the full edits with sound.

## Set up with a coding agent

Copy the prompt below into Codex, Claude Code, or another coding agent running on your computer. The desktop workflow is tested on Windows.

```text
Install Sunny Studio on this computer and open it for me.

1. Check my OS and look for an existing Sunny Studio installation.
   Preserve my projects, settings, and local edits. For a fresh install,
   clone or download https://github.com/sunnyparihar369/sunny-studio
   into a new folder.
2. Check for Node.js 22.14 or newer and npm. For MP4 export, also check
   Python 3, FFmpeg, and FFprobe. Install missing tools from trusted
   sources. Ask before making system-wide changes.
3. In the project folder, run npm ci for a fresh install. Then run
   npm run setup and npm run doctor. Check the reported style count.
   A fresh online setup should have 100 styles. Retry an interrupted
   download with npm run setup. Optional extras can stay uninstalled.
4. Run node studio/open.mjs and open the local URL it prints. Verify
   the studio loads, then tell me the URL, install folder, style count,
   and whether MP4 export is ready. Explain any remaining blockers.

Keep the server on localhost. Don't ask for API keys, connect accounts, use
paid services, or publish anything. Show me how to preview Nine Lives
without an AI account.
```

## Make your first cut

**Try a film without an AI account.** The included templates run locally. If your agent already opened Sunny, skip to step 3.

1. Install [Node.js 22.14 or newer](https://nodejs.org/). [Download Sunny Studio](https://github.com/sunnyparihar369/sunny-studio/archive/refs/heads/main.zip) and extract the ZIP.
2. Double-click **Open Sunny Studio.cmd** while online. Setup installs dependencies, checks for a browser and prepares **100 styles**. Sunny Original is built in. The first run downloads 99 [Lemo-Opuscar styles](docs/studio.md#visual-production-desk) from GitHub (about 36 MB). No separate style installation is needed.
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

The Windows launcher tries port 3927 if 3917 is busy. The direct Meta sign-in callback uses 3917. You can set `SUNNY_PORT` before starting the server.

</details>

## Inside the studio

![Sunny Studio with the style library, scene player, production team and editable audio and video timeline](docs/studio.png)

| Creative decision | Where to make it |
| --- | --- |
| Turn a brief into a storyboard | In **Agent settings**, connect Codex, Claude Code or OpenCode. Start with a topic, your own script or a research pitch. |
| Change a single shot | Select its timeline clip and direct the edit. Review the preview before exporting. [Animation guide](CINEMA.md) |
| Choose a look | Search Sunny Original and 99 styles from Lemo-Opuscar by Lemomo (LemoLab). [Style installation, credits and terms](docs/studio.md#visual-production-desk) |
| Narrate a film | Add OpenAI, ElevenLabs, Google Cloud, Sarvam, an OpenAI-compatible server or a custom HTTP voice service. [Voice profiles](docs/voice-and-series.md) |
| Produce a series | Reuse settings across episodes. Review each stage in **Manual** or configure **Autopilot** for delivery. [Series guide](docs/voice-and-series.md#make-a-series) |
| Publish a finished cut | Open **YouTube** or **Instagram**. Use one Zernio key for up to two existing channels or keep your direct connections. [Connect channels](docs/studio.md#quick-connect-with-zernio) |

New AI briefs need a configured provider. Connected tools can send data to their services and incur charges. Check destinations and visibility before enabling automatic publishing.

## Meet the production team

![The twelve Sunny Studio characters, from Director and Researcher to Video Critic and Publisher](docs/media/crew.png)

Choose **12 agents** beside **Production team** to see the cast. The Illustrator handles preset artwork. The Creative Animator programs motion and 3D shots. The Director coordinates revisions across the team.

[Meet the cast](studio/cast.mjs) · [Rebuild the mascots in Blender](design/README.md) · [Try five editable 3D explainers](docs/explainers.md)

## Support Sunny

If Sunny helped you finish a film, a coffee helps me build new animation tools and editable examples.

<a href="https://buymeacoffee.com/sunnyparihar369"><img src="docs/media/buy-me-a-coffee.svg" width="204" alt="Buy me a coffee to support Sunny Studio" /></a>

[Share a clip with the community](https://github.com/sunnyparihar369/sunny-studio/discussions). A short recording and a few words about how you made it can help the next creator.

You can also [contribute a scene](CONTRIBUTING.md), [report a bug](https://github.com/sunnyparihar369/sunny-studio/issues/new/choose) or star the project.

## Build on Sunny

- [Development and tests](CONTRIBUTING.md) · [Report a security issue privately](SECURITY.md)
- [Editor](studio/app.jsx) · [Motion engine](src/motion.mjs) · [Renderer](scripts/render_episode.py) · [Example projects](episodes)
- [MIT license](LICENSE) for original Sunny Studio code. Remotion and other dependencies have their own [terms and credits](THIRD_PARTY.md).

Keep your credentials, recordings and production history private. Back up personal projects with their generated media before moving an installation.
