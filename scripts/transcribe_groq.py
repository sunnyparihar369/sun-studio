"""Align word-level captions for each scene using Groq Whisper API.

Zero external Python dependencies (uses stdlib multipart upload).

Usage:
    python scripts/transcribe_groq.py episodes/sample-petrol-pump.json
"""

from __future__ import annotations

import argparse
import json
import mimetypes
import os
import sys
import urllib.error
import urllib.request
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GROQ_STT_URL = "https://api.groq.com/openai/v1/audio/transcriptions"


def load_dotenv(env_path: Path) -> None:
    if not env_path.exists():
        return
    for raw in env_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


def build_multipart(fields: list[tuple[str, str]], file_field: str, file_path: Path) -> tuple[bytes, str]:
    boundary = uuid.uuid4().hex
    parts: list[bytes] = []
    for k, v in fields:
        parts.append(
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="{k}"\r\n\r\n'
            f"{v}\r\n".encode("utf-8")
        )
    ctype = mimetypes.guess_type(str(file_path))[0] or "audio/wav"
    parts.append(
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="{file_field}"; filename="{file_path.name}"\r\n'
        f"Content-Type: {ctype}\r\n\r\n".encode("utf-8")
    )
    parts.append(file_path.read_bytes())
    parts.append(f"\r\n--{boundary}--\r\n".encode("utf-8"))
    return b"".join(parts), f"multipart/form-data; boundary={boundary}"


def transcribe_words(api_key: str, audio_path: Path, model: str, prompt: str) -> list[dict]:
    fields = [
        ("model", model),
        ("response_format", "verbose_json"),
        ("timestamp_granularities[]", "word"),
        ("prompt", prompt[:220]),
    ]
    body, content_type = build_multipart(fields, "file", audio_path)
    req = urllib.request.Request(
        GROQ_STT_URL,
        data=body,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": content_type,
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        err = e.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Groq Whisper HTTP {e.code}: {err}") from e

    words = data.get("words") or []
    return [
        {"word": w["word"].strip(), "start": round(float(w["start"]), 3), "end": round(float(w["end"]), 3)}
        for w in words
        if w.get("word", "").strip()
    ]


def main() -> int:
    load_dotenv(ROOT / ".env")

    parser = argparse.ArgumentParser(description="Extract word-level Hinglish captions via Groq Whisper API.")
    parser.add_argument("episode", help="Path to episode JSON")
    parser.add_argument("--model", default="whisper-large-v3-turbo")
    parser.add_argument("--force", action="store_true")
    args = parser.parse_args()

    api_key = os.environ.get("GROQ_API_KEY", "").strip()
    if not api_key or api_key == "your_groq_api_key_here":
        print("ERROR: Set GROQ_API_KEY in .env or environment first.", file=sys.stderr)
        return 1

    ep_path = Path(args.episode)
    if not ep_path.is_absolute():
        ep_path = ROOT / ep_path
    episode = json.loads(ep_path.read_text(encoding="utf-8"))

    for scene in episode["scenes"]:
        audio_file = scene.get("audioFile")
        if not audio_file:
            continue
        if scene.get("captions") and not args.force:
            print(f"[skip] {scene['id']} already has captions")
            continue
        wav_path = ROOT / "public" / audio_file
        if not wav_path.exists():
            print(f"[warn] missing audio file {wav_path}")
            continue
        print(f"[stt]  {scene['id']} ({wav_path.name})")
        scene["captions"] = transcribe_words(api_key, wav_path, args.model, scene.get("narration", ""))
        print(f"       aligned {len(scene['captions'])} words")

    ep_path.write_text(json.dumps(episode, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"\nUpdated {ep_path.name} with word-level captions.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
