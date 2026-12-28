# Narration and series production

Open **New video → Narration → Add voice service**. Name the profile, choose the service, enter its settings and save. **Test selected voice** sends a short sample to the selected service and may use credits. Saving alone makes no speech request. Install Python, FFmpeg and FFprobe before generating or importing audio.

| Service | Settings |
| --- | --- |
| OpenAI Speech API | API key, an available Speech API model ID and voice name. See the [speech guide](https://developers.openai.com/api/docs/guides/text-to-speech) for model availability. |
| ElevenLabs | API key, model ID and [voice ID](https://elevenlabs.io/docs/api-reference/text-to-speech/convert). |
| Google Cloud Text-to-Speech | An API key authorized for the service, [voice name and language code](https://cloud.google.com/text-to-speech/docs/reference/rest/v1/text/synthesize). |
| Sarvam | Use a preset like shubh or a saved svc- voice. Existing SARVAM_API_KEY users can still load their saved voices. |
| OpenAI-compatible | Full POST URL including /v1/audio/speech or the provider's equivalent, model ID and voice. Leave the key empty for a local server without authentication. |
| Custom HTTP | Supply the full POST URL, a JSON body, an optional key header and the response format. |

In the scene editor, enable speech generation and select a saved voice to regenerate just one line. Autopilot loads saved profiles when you open its settings. Account charges depend on your service. Only use voices you have permission to use and follow the provider's disclosure requirements.

## Connect another provider

Use HTTPS for a remote endpoint. A local bridge can use HTTP on localhost, 127.0.0.1 or [::1]. Use a direct endpoint without embedded credentials, query strings or redirects. Enter credentials only in the API key field. Choose Authorization with Bearer for tokens or a raw header such as X-API-Key.

For example, a custom JSON request could look like this.

```json
{
  "input": {"text": "{{text}}"},
  "speaker": "{{voice}}",
  "language": "{{language}}",
  "model": "{{model}}"
}
```

Sun Studio substitutes the values in strings, including nested arrays and objects. Use the exact field names supported by your provider. Leave the response field blank for a binary audio file. For JSON containing base64 audio, enter a path such as `audioContent` or `data.0.audio`. The per-request response limit is 24 MiB. Each request contains up to 1,000 characters. Check your provider's limits before a batch.

For services that use asynchronous jobs, WebSockets, signed requests, raw PCM, or a proprietary SDK, run an adapter exposing that simple HTTP contract, or use **Edit scene → Voiceover → Import a recording**. Select one WAV, MP3, FLAC, Ogg, M4A or WebM recording per scene, up to 16 MiB and ten minutes. Preview and accept the revision. Recordings are normalized locally. The scene follows the measured duration. Review its captions against what was actually spoken. The import does not transcribe audio.

## Storage

Windows encrypts saved profiles for the current account using the existing local vault. Public profile names and service types are visible to the local studio. Use **Session only** for temporary profiles. Other operating systems keep profiles in server memory until shutdown. Profile deletion removes the saved credentials and keeps rendered takes.

Profile metadata and protected settings live in `out/voice-profiles.json`. Generated and imported recordings, including samples, live under `public/audio`. Treat these directories as private, and keep them out of source control. Never place keys in project names, templates, episode text, endpoints or shared files.

## Make a series

1. Choose voice, style, animation mode, runtime, frame rate and quality in **New video**.
2. Expand **Produce a series**. Enter one idea per line or import UTF-8 CSV. Use up to 100 unique ideas. A CSV needs a brief or topic header and an optional hook column.
3. Enter shared direction for the cast, palette, setting and audience. Set an optional cost estimate in USD per episode.
4. Confirm automated generation and export, then choose **Start series**. No publishing account is required. This can use provider credits for every episode.
5. Open completed exports in **History**. Use **Stop** to interrupt production. Reopen **Produce a series** to resume the first unfinished episode after an interruption. If a session voice is gone, select a new voice and tick the option to replace it for remaining episodes. A failed episode can repeat model calls. Clearing remaining jobs keeps completed exports.

```csv
brief,hook
"How do whales communicate?","Imagine hearing a call across an ocean."
"Why do schools of fish turn together?","Watch the first fish turn."
```

The queue runs one episode at a time. `out/desk/series.json` tracks completed IDs, time and request counts. The optional estimate is user supplied. Actual usage and charges come from each provider. Publishing stays a separate decision in Publisher.
