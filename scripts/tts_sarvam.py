"""Generate per-scene WAVs with an existing Sarvam Studio voice or a preset.

Zero external Python dependencies (uses stdlib + ffprobe).

Usage:
    python scripts/tts_sarvam.py episodes/sample-petrol-pump.json
    python scripts/tts_sarvam.py --list-voices
    python scripts/tts_sarvam.py episodes/my-ep.json --voice-id svc-...
    python scripts/tts_sarvam.py episodes/my-ep.json --force
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
API = "https://api.sarvam.ai"


def load_dotenv(env_path: Path) -> None:
    if not env_path.exists():
        return
    for raw in env_path.read_text(encoding="utf-8-sig").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


def ffprobe_duration(path: Path) -> float:
    cmd = [
        "ffprobe",
        "-v",
        "error",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1:nokey=1",
        str(path),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return float(res.stdout.strip())


def chunk_text(text: str, limit: int = 2400) -> list[str]:
    text = text.strip()
    chunks: list[str] = []
    while len(text) > limit:
        breaks = list(re.finditer(r"(?<=[।.!?])\s", text[:limit + 1]))
        end = breaks[-1].start() if breaks else text.rfind(" ", 0, limit + 1)
        if end <= 0:
            end = limit
        chunks.append(text[:end].strip())
        text = text[end:].lstrip()
    if text:
        chunks.append(text)
    return chunks


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def request_json(req: urllib.request.Request, api_key: str) -> dict:
    req.add_header("api-subscription-key", api_key)
    try:
        with urllib.request.build_opener(NoRedirect).open(req, timeout=90) as resp:
            return json.load(resp)
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"Sarvam HTTP {exc.code}. Check your workspace, key and voice.") from None
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Sarvam connection failed: {exc.reason}") from None


def list_voices(api_key: str) -> list[dict]:
    voices = []
    while True:
        req = urllib.request.Request(f"{API}/voices?limit=50&offset={len(voices)}")
        data = request_json(req, api_key)["data"]
        voices.extend(data["voices"])
        if not data["voices"] or len(voices) >= data["total"]:
            return voices


def call_saved_voice(api_key: str, text: str, voice_id: str, language_code: str,
                     pace: float, sample_rate: int) -> bytes:
    fields = {"voice_id": voice_id, "text": text, "language_code": language_code,
              "pace": pace, "speech_sample_rate": sample_rate, "output_audio_codec": "wav"}
    boundary = uuid.uuid4().hex
    form = "".join(
        f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'
        for name, value in fields.items()
    ) + f"--{boundary}--\r\n"
    req = urllib.request.Request(f"{API}/voices/clone", data=form.encode("utf-8"),
                                 headers={"Content-Type": f"multipart/form-data; boundary={boundary}"})
    response = request_json(req, api_key)
    audio = base64.b64decode(response.get("audio_b64") or response.get("audio") or "")
    if audio[:4] != b"RIFF" or audio[8:12] != b"WAVE":
        raise RuntimeError("Sarvam did not return a WAV for the saved voice.")
    return audio


def call_sarvam_tts(
    *,
    api_key: str,
    text: str,
    language_code: str,
    model: str,
    speaker: str,
    pace: float,
    sample_rate: int,
    temperature: float,
) -> bytes:
    payload = {
        "text": text,
        "language_code": language_code,
        "model": model,
        "speaker": speaker,
        "pace": pace,
        "speech_sample_rate": sample_rate,
        "temperature": temperature,
    }
    req = urllib.request.Request(
        f"{API}/text-to-speech",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    body = request_json(req, api_key)

    audios = body.get("audios")
    if not audios:
        raise RuntimeError(f"Sarvam API returned no audio payload: {body}")
    return base64.b64decode(audios[0])


def concat_wavs(parts: list[Path], output: Path) -> None:
    if len(parts) == 1:
        parts[0].replace(output)
        return
    list_file = output.with_suffix(".concat.txt")
    list_file.write_text(
        "\n".join(f"file '{p.resolve().as_posix()}'" for p in parts),
        encoding="utf-8",
    )
    try:
        subprocess.run(
            ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(list_file), "-c", "copy", str(output)],
            check=True,
            capture_output=True,
        )
    finally:
        list_file.unlink(missing_ok=True)
        for p in parts:
            p.unlink(missing_ok=True)


def main() -> int:
    load_dotenv(ROOT / ".env")

    parser = argparse.ArgumentParser(description="Synthesize per-scene narration with Sarvam AI TTS.")
    parser.add_argument("episode", nargs="?", help="Path to episode JSON")
    parser.add_argument("--list-voices", action="store_true", help="List existing Studio clones without generating audio")
    voices = parser.add_mutually_exclusive_group()
    voices.add_argument("--voice-id", help="Saved Studio voice (svc-...), overrides SARVAM_VOICE_ID")
    voices.add_argument("--speaker", help="Use a Bulbul preset instead of a clone")
    parser.add_argument("--model", default=os.environ.get("SARVAM_MODEL", "bulbul:v3"))
    parser.add_argument("--language", default=os.environ.get("SARVAM_LANGUAGE_CODE", "hi-IN"))
    parser.add_argument("--pace", type=float, default=float(os.environ.get("SARVAM_PACE", "1.05")))
    parser.add_argument("--sample-rate", type=int, default=int(os.environ.get("SARVAM_SAMPLE_RATE", "24000")))
    parser.add_argument("--temperature", type=float, default=0.6)
    parser.add_argument("--pad", type=float, default=0.35, help="Trailing pause seconds added after voiceover")
    parser.add_argument("--fit", action="store_true", help="Fit a generated story to its requested runtime")
    parser.add_argument("--force", action="store_true", help="Regenerate audio even if WAV exists")
    args = parser.parse_args()
    if not args.list_voices and not args.episode:
        parser.error("Choose an episode or --list-voices.")

    api_key = os.environ.get("SARVAM_API_KEY", "").strip()
    if not api_key or api_key == "your_sarvam_api_key_here":
        print("ERROR: Set SARVAM_API_KEY in .env or environment first.", file=sys.stderr)
        return 1

    voice_id = "" if args.speaker else (args.voice_id or os.getenv("SARVAM_VOICE_ID", "")).strip()
    if args.list_voices:
        available = list_voices(api_key)
        for voice in available:
            mark = "*" if voice["id"] == voice_id else " "
            print(f"{mark} {voice['id']}  {voice['name']}  ({voice['status']})")
        if not available:
            print("No saved voices in this workspace.")
        if voice_id and not any(v["id"] == voice_id and v["status"] == "active" for v in available):
            print("Configured voice is missing or inactive in this workspace.", file=sys.stderr)
            return 1
        return 0
    if voice_id and not voice_id.startswith("svc-"):
        parser.error("Expected a saved Sarvam voice ID starting with svc-.")
    speaker = args.speaker or os.getenv("SARVAM_SPEAKER", "shubh")
    settings = {"language_code": args.language, "pace": args.pace, "sample_rate": args.sample_rate}
    if voice_id:
        settings.update(voice_id=voice_id)
    else:
        settings.update(model=args.model, speaker=speaker, temperature=args.temperature)
    generate = call_saved_voice if voice_id else call_sarvam_tts
    ep_path = Path(args.episode)
    if not ep_path.is_absolute():
        ep_path = ROOT / ep_path
    episode = json.loads(ep_path.read_text(encoding="utf-8"))

    out_dir = ROOT / "public" / "audio" / episode["id"]
    out_dir.mkdir(parents=True, exist_ok=True)

    for scene in episode["scenes"]:
        narration = ((scene.get("speechText") if voice_id else None) or scene.get("narration") or "").strip()
        if not narration:
            continue

        fingerprint = json.dumps([settings, narration], sort_keys=True).encode()
        tag = hashlib.sha256(fingerprint).hexdigest()[:16]
        rel_audio = f"audio/{episode['id']}/{scene['id']}-{tag}.wav"
        wav_path = ROOT / "public" / rel_audio

        if wav_path.exists() and not args.force:
            print(f"[skip] {scene['id']} already exists ({rel_audio})")
        else:
            print(f"[tts]  {scene['id']} -> {voice_id or speaker} / {args.language}")
            chunks = chunk_text(narration, limit=1000 if voice_id else 2400)
            tmp_parts: list[Path] = []
            for idx, chunk in enumerate(chunks):
                audio_bytes = generate(api_key=api_key, text=chunk, **settings)
                part_path = out_dir / f".{scene['id']}.part{idx}.wav"
                part_path.write_bytes(audio_bytes)
                tmp_parts.append(part_path)
            concat_wavs(tmp_parts, wav_path)

        dur = ffprobe_duration(wav_path)
        if args.force or scene.get("audioFile") != rel_audio:
            scene.pop("captions", None)
        scene["audioFile"] = rel_audio
        scene["voiceSeconds"] = dur
        scene["durationSec"] = round(dur + args.pad, 2)
        print(f"       duration={dur:.2f}s  -> scene={scene['durationSec']:.2f}s")

    if args.fit:
        from fit_voice import fit_voice
        fit_voice(episode, ROOT, ffprobe_duration)

    ep_path.write_text(json.dumps(episode, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"\nUpdated {ep_path.name} with audioFile paths and exact Sarvam durations.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except RuntimeError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        raise SystemExit(1)
