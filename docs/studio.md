# Sun Studio guide

![Sun Studio logo](../studio/sun.svg)

### Updating an existing installation

Keep your current project folder, including local settings, recordings and the `out` directory. For a Git checkout, run `git remote set-url origin https://github.com/sunnyparihar369/sun-studio.git` and update as usual. Stop the previous local server before reopening the studio with **Open Sun Studio.cmd** or `npm run desk`.

New installs can use `SUN_STUDIO_PORT`, `SUN_STUDIO_BROWSER` and `SUN_STUDIO_AI_REVIEW`. Existing `SUNNY_*` variables still work. If both are set, the new name takes priority.

Double-click **Open Sun Studio.cmd** on Windows to enter the studio. The top bar keeps **Agent settings**, **YouTube** and **Instagram** available across the workspace. On smaller screens switch between **Styles**, **Preview** and **Team**. To change the current production, use the sliders next to the project title.

## Local connections

This desktop workflow targets Windows. Keep the server on loopback. Copy .env.example to .env and use your own credentials. Keep .env, OAuth files, local account records, voice recordings, generated media and the out directory out of source control. Never distribute a populated installation.

### AI provider

Open **Agent settings** in the top bar. Install and sign into one of the following tools under the same Windows user as the studio.

| Local CLI | Sign in from a terminal | Optional model |
| --- | --- | --- |
| [Codex](https://developers.openai.com/codex/cli/) | `codex login` | A Codex model ID |
| [Claude Code](https://code.claude.com/docs/en/cli-reference) | `claude auth login` | A Claude model ID or alias |
| [OpenCode](https://opencode.ai/docs/cli/) | `opencode auth login` | A provider/model ID |

Select the provider, leave the model blank to use the CLI default, and click **Test connection**. This sends a small text request with possible billing. **Use provider** saves the choice globally in out/account/agent.json. Installation detection does not establish login. After changing PATH, restart the server. Alternatively put an absolute executable or JavaScript entry path in the corresponding PAISA_*_PATH setting in .env. Use a current CLI with noninteractive JSON support. OpenCode requires run --pure and --format json.

Writing, research pitches, animation, reviews, revisions and copy use this choice. Use a vision-capable model for animation and visual review. The CLI receives the relevant script, brief, creative context or selected frames. CLI history, configuration and usage policies belong to that provider. Gemini opening analysis, speech synthesis and YouTube search use separate credentials. Existing local YouTube skill guides and tools are detected in ~/.codex/skills or the directory specified by the PAISA_SKILLS_DIR environment variable. Without those extras the core workflow uses the built-in writing direction and leaves hook and title scores blank. Individual Skills tools still require their installed files.

### Agent usage and retries

In **Agent settings**, expand **Current production** or **All agent usage**. Click **Rescan** to refresh. Studio counts requests, failures and tokens reported by the CLI from the time tracking is installed. Cached tokens are already included in input. Unmetered calls have no reported totals. Compare these numbers with the provider's billing dashboard for actual charges. Voice synthesis is billed separately.

The optional **Utility model ID** uses the same CLI for live Ask only replies, weekly plans and comment triage. Leave it blank to keep the current model for everything. **Test utility model** sends a small request that can use credits. Animation, scriptwriting and reviews always use the main model.

For an interrupted animation, leave the retry direction blank to keep the plan and reuse a matching compiled draft or repair request when available. A changed brief, timing, style or model can require fresh work. Studio checks the frames again before visual approval. On longer shots the animator can return precise edits and reuse reviewed drawing functions within the production. Full replacements are still available for structural changes.

Aggregate counters live in out/account/agent-usage.json and out/desk/&lt;production-id&gt;/agent-usage.json. These files contain agent names, provider and model identifiers, and counts. Drafts waiting for review are separate local project files under pending/.

### Publishing destinations

#### Quick Connect with Zernio

Use this optional connection on Windows for YouTube videos, Shorts and Instagram Reels. Existing direct connections keep working. Each creator uses their own Zernio workspace and key.

1. [Sign up](https://zernio.com/signup) or open the [Zernio dashboard](https://zernio.com/dashboard). Check the [free allowance](https://docs.zernio.com/pricing/social) for your workspace. Leave payment details out and stop if asked for a paid plan.
2. In **Connections → New Connection**, authorize YouTube and/or Instagram. Use [Instagram Login](https://docs.zernio.com/platforms/instagram) for a Creator or Business account without a linked Facebook Page. Keep the total to two channels across the workspace.
3. Create a [Zernio API key](https://zernio.com/dashboard/api-keys) with workspace access to Accounts, Billing and Publishing, including permission to create posts. A key limited to specific profiles can hide usage and will leave channels read-only. Disable unrelated permission groups.
4. Open **YouTube** or **Instagram** in Sun Studio, click **Connect with Zernio**, paste the key into the password field and choose **Verify & import channels**. Sun Studio checks account and billing information. It never creates a social connection, changes a subscription or adds a card. The key is encrypted for your Windows user in `out/account/zernio.json`. Keep that folder private.
5. After adding or reconnecting a channel on Zernio, use **Refresh channels**. **Disconnect** removes the Zernio key and channel list from this installation. Revoke the key and manage scheduled posts on Zernio separately.

If you see **Read-only**, Sun Studio imported the channels but paused publishing. Quick Connect explains which check failed. You can still check the status of existing posts. Use **Refresh channels** to check again after resolving the issue, or use Direct Connect. You do not need to add a payment method to Sun Studio.

Sun Studio checks access, automatic upgrades, invoices, accrued charges, workspace account count and available post allowance on import and before publishing. Paid subscriptions, more than two accounts, or an unverifiable allowance pause publishing. For usage-based billing flagged as paid, Sun Studio also requires a positive monthly free credit from Zernio and zero accrued charges. A one-time credit alone does not qualify. These checks cannot control changes made on Zernio or guarantee future pricing.

**Where your video goes.** Only select a Zernio destination if you want the MP4, any selected thumbnail and the posting details sent to that service. Zernio hosts media at URLs accessible to anyone with the link, even if YouTube visibility is private. See [Zernio media uploads](https://docs.zernio.com/guides/media-uploads). Use Direct Connect if you prefer to send media straight to Google or Meta.

#### Direct Connect

Choose **YouTube** or **Instagram** in the top bar, or **Publisher → Manage channels**. For YouTube, click **Set up YouTube** and import the Desktop OAuth JSON from Google Cloud or enter its client ID and secret. Choose **Connect YouTube** to sign in, then **Add another YouTube** for additional channels. The app credentials entered here are saved under out/account/connected-apps.json with secrets protected by Windows DPAPI. Reconnecting the same channel updates its local credentials. Existing single-channel credentials and upload records remain readable.

For Instagram use [Meta's Instagram API with Facebook Login](https://www.postman.com/meta/instagram/documentation/6yqw8pt/instagram-api). Use an Instagram Business or Creator account linked to a Facebook Page you manage. Set up your Meta app with pages_show_list, pages_read_engagement, instagram_basic and instagram_content_publish. Grant only the Pages you want the studio to manage. Meta may require additional review or business verification for use outside app roles.

- Choose **Set up Instagram → Meta app**. Enter your Meta app ID and secret, save, then choose **Connect Instagram**. The studio can also read META_APP_ID and META_APP_SECRET from .env when no app has been saved in the interface. Register http://localhost:3917/oauth/instagram/callback as the exact valid OAuth redirect for local development. Set META_LOGIN_CONFIG_ID for a Facebook Login for Business configuration using a user token and the listed permissions. Reopen Publisher after changing settings.
- **Set up Instagram → Access token** supports an existing token from your own app, including when the app cannot use a localhost callback. The studio resolves the linked Instagram accounts and saves Page tokens encrypted for your Windows user. Reconnect if permissions expire. Disconnect removes the local record. Revoke access separately in Google or Meta.

#### Review delivery

Select destinations explicitly for each video. Use a single connection per channel. Manual mode supports one shared YouTube package and one editable Reel caption. Check the exact list in **Review delivery** before confirming. YouTube visibility, scheduling and thumbnails apply only to YouTube. Selecting Instagram requires separate confirmation in both Manual and Autopilot.

Reels are public immediately through Direct Connect and Autopilot. In manual Publisher, select only Zernio destinations for Instagram to enable **Reel release → Schedule with Zernio**. Choose the local time independently of the YouTube schedule. A missed schedule stops submission. A **Scheduled** receipt means Zernio accepted the future time. Use **Check status** to reconcile processing or scheduled posts, and manage failed or cancelled posts in your Zernio calendar.

Each account has a separate receipt. Keep the original package and caption for an interrupted upload. Direct Instagram retries check the original container. With Zernio, Sun Studio only checks an existing post once it has an ID. If the creation response is lost, retry with the original package within 23 hours. Sun Studio reuses the same request key. After that window, check your Zernio calendar before attempting a separate upload.

## Sound Designer and Video Critic

The legacy effect and loop choices look for your own licensed WAV files in `public/sfx/` named `paisa-chime.wav`, `paisa-sweep.wav`, `paisa-impact.wav`, `paisa-pop.wav`, `paisa-suspense.wav`, `paisa-drive.wav` and `paisa-calm.wav`. These recordings are optional. Local audio and the working installation's sound bank are excluded from the public source.

When the optional post tools are installed, new productions get a sound pass after animation and voice timing. The Sound Designer picks scene effects and ambience, accounts for the loudest point of each effect, and lowers the mix in narrated scenes. In Manual mode, listen to individual cues and adjust their sliders before approving the mix. Zero mutes a cue. Use **Skip new effects** to keep only your existing audio. Review the combined result in the player.

In **Production team → Sound Designer**, try “Replace this scene's effects with a camera shutter at two seconds.” Use the scene editor for direct choices. Earshot renders sounds from its catalogue on the CPU and caches variations. Listen to the proposed take before accepting it. A request may map to an approximation. Keep `public/sfx/earshot/` when moving projects.

**Video Critic** runs after export. For an older MP4, open it from History and choose **Run Video Critic**. Manual export starts with local checks. Choose Run Video Critic to request AI review, or set SUN_STUDIO_AI_REVIEW=1 before launch. The local Claude Video sampler extracts up to 120 frames. Up to 16 representative frames, their timestamps and the corresponding storyboard text go to the selected AI provider for visual feedback. The full movie and audio stay local. Earshot measures audio in windows of up to 15 seconds. The review checks visual samples, peak levels and silence. It does not transcribe speech, verify claims, or guarantee that every defect is visible. A new export can get a measured gain reduction when its peak is too high. Rechecking an existing MP4 leaves its bytes unchanged.

Use a timestamped finding to open the matching scene and agent with a suggested request. Review it and send it to preview a change. Export the revised cut for a new check. Critical issues or incomplete checks stop automatic delivery. An explicit manual override is available in Publisher. This workflow uses the selected CLI for AI planning and review. Voice generation, music selection and paid Gemini research keep their existing settings.

To restore the pinned [Earshot](https://github.com/Leonxlnx/earshot) and [Claude Video](https://github.com/bradautomates/claude-video) sources and local environment on Windows, install Git, uv, FFmpeg and ffprobe, run `scripts/install-post.ps1` in PowerShell and restart the studio. The installer generates 20 effect and ambience types with up to two checked variations each. It uses the measurement package without the optional listening models. Each production keeps the review in its own `out/desk/<id>/critic` directory.

## Voiceover and series

[Connect a hosted or local voice, import recordings, and queue episodes](voice-and-series.md). [Remix a procedural 3D example](../CINEMA.md) without an AI account.

## Choosing the animation workflow

Choose **New video → Animation mode → Creative Animator · 3D & explainers** to generate original Three.js sets and articulated actors. Choose **Presenter in every shot** for a speaking host, **Director chooses per shot** for a mix of dialogue and cutaways, or **Off-screen narration** to leave mouths at rest. Describe the recurring host, setting, physical action and camera in the brief. Styles influence shapes, colors and lighting. The 3D mode uses stylized characters and procedural geometry.

Use **Explainer direction** to guide engineering, atlas, science, finance or product shots. The [explainer guide](explainers.md) covers the five local templates, camera framing, materials and word-level narration timing.

For example, try “In a tiny bookstore, have a curly-haired presenter lift a coin from waist to eye level. Follow it with the eyes, point to it with the opposite hand and pull the camera back to reveal growing stacks of coins.”

Choose a voice for speech. For generated scripts, Manual and Autopilot record before animation so movements follow the measured voice. Saved episode templates retain their original workflow. One actor can speak at a time. Use **Direct this shot** to redirect a gesture, or **Edit scene → Creative Animator** to change a saved take.

Lip-sync runs locally using [Rhubarb Lip Sync](https://github.com/DanielSWolf/rhubarb-lip-sync) in phonetic mode. Windows installations can restore the pinned CLI with `scripts/install-lips.ps1`. You can also set `RHUBARB_PATH` to an existing executable before launching. The review browser uses the local Playwright Core and a Chrome or Edge installation. A WebGL 2 capable browser is needed for playback. Preserve the narration in `public/audio/` when moving a project.

**New video → Animation mode → Creative Animator** is an optional mode. Preset animation is the default. Use a short Manual test to try a style first. Describe the main action, camera move and final pose in the brief. The selected provider writes original JavaScript for each shot using a 2D drawing API with transforms, curves, gradients, polygons and isometric solids. Lemo styles guide the artwork. For the existing Three.js miniature sets, sprite animation or a faster layered preview, choose **Preset animation**.

For new Creative Animator shots, the director uses one model request per group of up to eight shots. Writing and reviewing the animation takes at least two more requests per shot. A rejected shot can receive up to two automatic rewrites. A new direction or retry may require another plan. Playing an existing preset leaves these agents idle.

Open **Visual review** in the storyboard or **Animation review and source** in the editor to inspect the shot plan, the frames around its main action and the reviewer's observations. The reviewer sees twelve samples and two higher-resolution views. Watch the full moving shot too. Short-lived defects can fall between samples.

In manual runs, use **Direct this shot** to change the staging, timing or camera. For a saved cut, open **Edit scene → Chat → Creative Animator** and preview the revision before accepting. Autopilot stops on unresolved errors. See [directing a sequence](../CINEMA.md#directing-a-sequence) for examples and timing controls.

The local worker evaluates each frame in QuickJS WebAssembly with resource limits. It writes validated drawing commands to compressed tracks. The dashboard and Remotion play these tracks without executing generated code. Keep `public/motion/` together with `out/desk/` when moving or backing up projects. Saved episodes include the source code. The tracks, review sheets, local logs and previous versions can use significant disk space on long productions.

## Live chat during production

Open **Chat with Director** in Production team or click an agent while the job is running. Use **Ask only** for questions about the current run. Use **Give direction** for a change. Each message uses the current production as its scope. The chat shows queued, applying and applied states, plus a comparison of the first changed script line. The conversation carries into the completed cut’s whole-video chat.

In the Art director chat, **Switch to Director** keeps your unsent message and the selected scene. It does not forward past messages.

While writing, choose **Script editor** for narration, **Art director** for visual direction or **Director** for both. The **Hook viewers in 10 seconds** shortcut fills the message box so you can edit it before sending. The writer uses a word budget as a timing estimate. Listen to the recorded preview to check the exact duration. Requests during generation are processed after the active model call. In Manual script review, directing a change submits the draft including your current edits and returns it for a new approval. In Autopilot the revised script goes forward automatically.

Once the script is locked, animation notes from the Director, Art director or animator affect the current shot or batch and those that follow. The active shot may be regenerated, which can use more model time. For a previous shot, use the storyboard controls or **Chat with Director** on the completed cut. During recording and rendering you can ask questions. Chat cannot authorize a voice charge, change the destination or approve an upload.

## Choose a production mode

**Manual** is the default. Pick a pitch in Researcher, enter a brief or select an episode. Choose a style, aspect ratio and voice, then approve the idea. A new script offers the reviewed opening and matching alternatives. The first review lets you edit the opening, all scene captions, the spoken Hindi for your clone and visual direction. Approving a generated script with a voice selected starts paid synthesis. The second review lets you inspect the timed storyboard and edit illustrated headlines. Stay paused to check the timeline. Use **Review** to return. After approving the storyboard, play the full preview, then choose **Approve preview & export**. Review the MP4, title, description, tags, thumbnail and visibility in Publisher before confirming upload. Stop cancels a pending review. Keep the server running during a review.

### Story and timing checks

For new briefs, the Director plans an answerable question, evidence, an ending and recurring visual before the writer starts. Shorts are drafted in one pass. Long-form batches share the outline, previous lines and remaining word budget. A separate editorial pass checks the actual spoken lines, hook, title, numbers, fluency and ending before recording. The writer can redraft twice. Manual approval edits are checked again if they change the script. A failed manual edit returns to review. Existing saved templates keep their own narration and timing.

The voice stage measures complete WAVs and allocates pauses and small tempo changes between 0.86x and 1.15x. If the reading is too far off, one new draft uses the measured speaking rate. Manual mode asks for approval again before recording changed lines. Autopilot can record that second pass automatically. Both can incur additional speech provider charges. An unresolved mismatch stops production before animation. Every new generated cut must match the selected frame count before preview or export. Manual timeline revisions can explicitly change the runtime.

The local writing direction lives in studio/channel-voice.md. Reference studies include the [Paisa Decode petrol pump](https://www.youtube.com/watch?v=eebHBJ751NE) and [turf business](https://www.youtube.com/watch?v=uqdHZJAI_tE) explainers and the Desi Shark Tales [repair shop](https://www.youtube.com/shorts/CXBhMP9it_E) and [wall](https://www.youtube.com/shorts/aHKK_XIBUOY) stories. These guide structure and delivery. The writer must independently support facts and use original material.

**Autopilot** runs once each time you start it. Choose the channel in Publisher, then select a saved voice, format, visibility, audience and synthetic content declaration in Autopilot. Check the displayed destination. Selecting **Run & publish publicly** authorizes one public upload without any further approval prompts. Private and unlisted runs are also available. The agent chooses an unused pitch from recent research, a hook and style. It builds the narrated cut, renders and checks it, chooses a title and cover, and uploads privately before applying the selected visibility. This uses your connected accounts, API credits and local rendering resources. Editorial checks are automated. They can miss errors, especially in financial examples. Stopping prevents further steps but cannot retract requests already sent to YouTube.

The studio must remain running. Closing the browser tab does not stop work. A server restart ends an unfinished run. A failure does not automatically publish another idea. Review completed renders and partial deliveries in History and Publisher. Daily scans under **Researcher → Scan settings** only refresh pitches. They never start video production or authorize an upload.

## Researcher and Publisher

The agent buttons are at the top of Production team. Refresh the tab after updating the studio.

**Researcher** searches public YouTube uploads for up to five comma-separated topics. Choose **Upload window** for the last 24 hours, 3, 7, 14 (default), 30 or 90 days, or enter custom local dates and times. Presets roll forward on each scan. Custom ranges stay fixed. **Scan settings** lets you save the window, topics and pitch preferences and enable daily scans. Missed daily scans catch up on restart.

Select an animation style in Studio. Researcher uses its visual guidance when suggesting the first shot. **Original premise** uses a storytelling pattern from a source to explore a different subject. **Same question** keeps the source subject and central question. Choose Roman Hinglish, Hindi or English for the pitch. This preference does not change your narration settings.

Use **Pitch from this video** for one saved upload or **Pitch from outliers** for up to 15 of the strongest measured outliers in the displayed channel or shortlist. Both actions use your selected AI provider and reuse saved data without another YouTube search or Gemini request. You can get up to three reviewed pitches from distinct videos, including several from the same channel. The review summary shows skipped sources and reasons for rejected drafts. The most recent 12 manual picks are kept separately from the topic scan. Only full scans feed Autopilot.

Under **Competitors**, paste a YouTube @handle, handle URL, /channel/ URL or UC channel ID and click **Track**. You can also track a channel directly from a source video. **Refresh uploads** checks the watchlist with YouTube alone. **Scan now** includes competitors alongside topic searches and develops pitches with the selected CLI. Tracking and both scan buttons save the selected settings. The watchlist shows eligible public uploads even if they were pitched before. Use **Latest first**, **Highest multiple** or **Outliers only** for each channel. A partial history warning appears when the lookup reaches its limit of 500 playlist entries per channel. Older windows can be incomplete.

An **Outlier** has at least 2x the median views of the same channel's 4 to 10 most recent earlier uploads between half and twice its duration. Earlier uploads may predate the selected window. The score excludes the candidate and livestreams. With too little history or a zero median the score is unavailable. During the first 24 hours, videos below 2x show **Too early**. After that, **Above usual** begins at 1.25x and **Below usual** means under 0.75x. These are current public view totals. Older videos have had longer to accumulate views. The separate hourly figure shows measured change across scans when available, otherwise an average since release. Public views cannot prove retention.

YouTube requests use the system YOUTUBE_API_KEY or the project .env value and consume API quota. Full scans use the selected CLI. Local settings and the latest reports are in out/research.

If you add GEMINI_API_KEY to .env, the next scan can send up to three public YouTube URLs to Gemini for opening analysis (up to 30 seconds each). This may incur charges. You can change GEMINI_MODEL or disable analysis in Autopilot. Previously analyzed openings can be reused. Check source links before using a pitch. Enter verified facts in the production brief.

Open **Publisher** or click **Publish** next to the finished MP4. Check the destination, aspect ratio and duration. Studio reads the export when available and labels timeline estimates. A square or vertical video up to three minutes qualifies as a [YouTube Short](https://support.google.com/youtube/answer/15424877). Landscape videos and longer vertical videos use long-form packaging.

- **Shorts** get hook-focused SEO drafts without chapter markers. Scrub the video, step by frame or jump to a scene, then save to download a 1080 × 1920 JPEG. The timestamp identifies the frame to [select in the YouTube mobile app](https://support.google.com/youtube/answer/10343433). Sun Studio skips custom thumbnail uploads for Shorts, including older packages.
- **Long-form** drafts include chapters when timing permits. Landscape videos retain the 1280 × 720 thumbnail editor. Vertical exports use a portrait frame.
- **Instagram Reels** have a separate caption editor and an optional AI caption draft. The video and caption go to Instagram. The portrait JPEG is available for separate use.

Generating SEO or drafting a caption uses your agent. Picking and saving a frame runs locally. Regenerating a package replaces its existing copy. The footer explains missing information. Select the destination, answer the required questions and save your edits, then choose **Review & publish**. Check each account, preview and visibility before the separate confirmation step.

1. In Google Cloud, enable YouTube Data API v3, configure OAuth consent and add your Google account as a test user if applicable. Download a Desktop OAuth client and import its JSON from the YouTube setup screen, or save it as youtube-client.json in the project root. The studio also recognizes compatible web client files in the parent Downloads folder with the exact registered redirect http://127.0.0.1:8765/oauth/youtube/callback. Select only a client you own.
2. Click Connect YouTube. Choose the intended channel on Google's consent page and verify its name in Publisher. The youtube.force-ssl scope allows channel management, uploads, thumbnails and visibility changes. The refresh token is protected with Windows DPAPI under out/account. Disconnect removes the local token. Manage grants in your Google account. Keep out/ and all credential files private.
3. Choose Private, Unlisted, Public or a future local time. Direct Connect starts privately with subscriber notifications disabled. Long-form custom thumbnails require channel permission. Select the default thumbnail option if needed.
4. If delivery stops, check the existing YouTube link and use Review delivery for that production. Partial uploads and delivery receipts live in out/desk alongside each export. Do not remove these files mid-upload. Closing the studio does not cancel a schedule already accepted by YouTube.

Run the offline integration tests with `node --test studio/flow.test.mjs studio/youtube.test.mjs`.

## Visual production desk

The launcher tries port 3927 if 3917 is occupied. For a foreground server, run `npm start` and visit the printed local address. The command `npm run studio` opens the Remotion composition editor.

1. Browse **100 styles** in the library. Keep Sun Original or select a [Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar) poster to see its reference and choose **Use**. The current preview remains unchanged until you build.
2. Choose **New video**. Select **Use an existing template** for a saved episode or **Start from scratch** for a new brief. Include verified figures, context and sources. A new brief supersedes the selected episode. Set the aspect ratio. For cloned speech, add a local API key per the section below, click **Voices**, and choose a clone explicitly.
3. Choose **Review template script** for a saved episode or **Approve idea & prepare script** for a new brief. Approve the script, storyboard and preview to export. The local original sample with no new narration needs no AI account. A new brief uses the selected CLI for writing, direction and illustrations. Restyling an existing episode uses the selected CLI for direction and illustrations. This sends the relevant brief, narration and style instructions to the selected CLI and uses account quota. Selecting a voice sends spoken text to the chosen service and may use credits.
4. Click a team row for details, review **Activity**, play the draft and click the timeline to seek. Check AI-generated data, script, legibility and artwork before publishing. **Approve preview & export** uses the finished preview without repeating generation. **History** restores completed drafts and renders. Job files live in `out/desk/<id>`, finished files in `out/`, and generated voice files in `public/audio/<id>/`. Keep these together. Stop cancels outstanding local work, but does not refund calls already sent.

**First launch.** The Windows launcher, `npm run setup`, `npm start` and `npm run desk` automatically prepare the library. Sun Studio downloads the 99 guides, style metadata, preview posters and license notices directly from a [pinned Lemo revision](https://github.com/lemomo-ai/lemo-opuscar/tree/439b98af08b04400f8fd8a8dd19cd773c0c96532) on GitHub. The download is about 36 MB and needs no Git installation or account. Sun Studio verifies each downloaded file against `studio/styles.lock.json` and caches it in `out/style-library/`. After setup the style browser works offline.

**If a download stops**, you can still use Sun Original. Close the running server when it is idle and reopen the launcher online, or run `npm run setup` and restart the server. Setup retries missing and damaged files. Check the count with `npm run doctor`. Allow access to `raw.githubusercontent.com` for the first download.

**Existing installations.** Valid styles in `~/lemo-opuscar/styles` take priority. Sun Studio stores any missing styles separately and leaves that directory alone. To use only your own library and disable automatic style downloads, set `LEMO_OPUSCAR_HOME` to the parent of your `styles` directory before starting setup. An empty directory gives you Sun Original alone.

Style guides direct newly generated SVG illustrations, palettes, motion and typography. The local player and exporter share the same Remotion timeline. The illustrations use a limited set of camera moves. Styles involving photography, 3D, painterly rendering or complex motion are vector interpretations. The native charts stay available via Sun Original. Script/visual work uses the selected CLI when requested, while narration, editing and technical QA use the Sarvam, Remotion and FFmpeg tools. Automatic delivery requires starting a run in Autopilot.

**Gallery credits.** [Lemo-Opuscar by Lemomo (LemoLab)](https://github.com/lemomo-ai/lemo-opuscar), including Memphis Diorama by EianLu and Crayon World 3D by 2nd1st. The installer retrieves unchanged guides and posters. Posters serve as local references and stay out of rendered videos. See [licenses and third-party credits](../THIRD_PARTY.md#lemo-opuscar-style-library) before redistributing materials or using the guides in a commercial product.

Example **Remotion + Sarvam AI + FFmpeg** production studio for clean, high-retention Indian finance explainers (dual-format **16:9 long-form** and **9:16 Shorts**).

Tuned for laptops with ~8 GB RAM (`concurrency=2`, scene-by-scene rendering, lossless FFmpeg concat, `-14 LUFS` YouTube loudness mastering, and automatic QA contact-sheet generation).

---

## Quick Start

### 1. Configure API keys
Copy `.env.example` to `.env` and fill in your key(s):
```env
SARVAM_API_KEY=your_sarvam_api_key_here
SARVAM_VOICE_ID=
SARVAM_MODEL=bulbul:v3
SARVAM_SPEAKER=shubh
SARVAM_LANGUAGE_CODE=hi-IN
SARVAM_PACE=1.05

# Optional: word-level Hinglish karaoke captions
GROQ_API_KEY=your_groq_api_key_here
```

For a saved voice, omit the explicit speaker option shown below. Use a key for the same workspace as your saved Sarvam Studio voices. Run `python scripts/tts_sarvam.py --list-voices` and copy the desired active `svc-...` ID into `SARVAM_VOICE_ID` in `.env`. This listing does not generate speech. Override a single run with `--voice-id svc-...`. Use `--speaker shubh` for a Bulbul preset.

### 2. Preview interactively in Remotion Studio
```powershell
npm run studio
```
Select **`FinanceEpisode16x9`** or **`FinanceShort9x16`**.

### 3. Generate Sarvam AI voiceover + exact durations
```powershell
New-Item -ItemType Directory -Path out -Force | Out-Null
Copy-Item episodes/sample-petrol-pump.json out/my-episode.json
python scripts/tts_sarvam.py out/my-episode.json --speaker shubh
```
Saved voices use [Sarvam's clone endpoint](https://docs.sarvam.ai/api-reference/voice-cloning/clone). Use native Hindi in `speechText` for clones and keep display text in `narration`. If omitted, the script speaks `narration`. Update both when editing. This step consumes credits for new audio. It writes per-scene WAVs under `public/audio/<episode-id>/`, measures them with ffprobe and updates the episode JSON. Changing the voice or spoken text replaces audio references and clears old word timings. Re-run caption alignment and use `--force` when rendering previously cached video clips.

### 4. (Optional) Align word-level captions via Groq Whisper
```powershell
python scripts/transcribe_groq.py out/my-episode.json
```

### 5. Render RAM-safe & master for YouTube
```powershell
# 16:9 long-form
python scripts/render_episode.py out/my-episode.json --format 16x9

# 9:16 Short
python scripts/render_episode.py out/my-episode.json --format 9x16

# Re-render only one edited scene and re-stitch
python scripts/render_episode.py out/my-episode.json --format 16x9 --scene s04-waterfall
```
Outputs:
- Final mastered MP4: `out/<episode-id>-16x9.mp4` (normalized to `-14 LUFS`)
- Visual QA frame grid: `out/<episode-id>/16x9/qa-grid.png`

---

## Built-in Reusable Finance Components
- **`hook`** — High-impact 0–3s hook title card with optional counting stat badge
- **`counter`** — Hero animated rupee counter with Indian comma formatting (`₹12,50,000`)
- **`breakdown`** — Staggered horizontal cost-breakdown bars with exact amounts & `%`
- **`waterfall`** — Unit-economics profit waterfall (`Gross Margin → Costs → Net Profit`)
- **`comparison`** — Side-by-side *Myth vs Reality* split card
- **`hero`** — Stylized illustration slot (`public/assets/*.png`) with Ken Burns zoom + animated callout pins

## Adding Sound Design & Hero Art
- Drop royalty-free SFX WAVs (`whoosh.wav`, `pop.wav`, `cash.wav`) into `public/sfx/` and reference them in any scene's `"sfx"` array.
- Drop background music into `public/audio/` and set `"bgmFile": "audio/bgm.mp3"` + `"bgmVolume": 0.08` on the episode JSON.
- Drop stylized isometric/editorial PNGs into `public/assets/` and reference them via `"imageSrc": "assets/your-image.png"` on `hero` scenes.
