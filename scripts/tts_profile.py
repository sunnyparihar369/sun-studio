"""Voice profiles arrive on stdin. Never persist or print the request or its credentials."""
import base64
import hashlib
import json
import math
import re
import subprocess
import sys
import tempfile
import urllib.request
import urllib.error
import urllib.parse
from pathlib import Path

from tts_sarvam import (ROOT, call_saved_voice, call_sarvam_tts, chunk_text,
                        concat_wavs, ffprobe_duration)
from fit_voice import fit_voice
from speech_timing import boundaries, display_words

LIMIT = 24 * 1024 * 1024


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def expand(value, params):
    if isinstance(value, dict):
        return {k: expand(v, params) for k, v in value.items()}
    if isinstance(value, list):
        return [expand(v, params) for v in value]
    if isinstance(value, str):
        return re.sub(r"\{\{(text|model|voice|language)\}\}", lambda m: params[m[1]], value)
    return value


def synth(p, text, timing=None):
    kind, key, voice, model = (p[k] for k in ("kind", "key", "voice", "model"))
    header, token, path = "Authorization", "Bearer " + key, ""
    if kind == "sarvam":
        args = dict(text=text, api_key=key, language_code=p["language"], pace=1, sample_rate=24000)
        if voice.startswith("svc-"):
            return call_saved_voice(voice_id=voice, **args)
        return call_sarvam_tts(model=model, speaker=voice, temperature=.6, **args)
    if kind in ("openai", "compatible"):
        url = p["url"] if kind == "compatible" else "https://api.openai.com/v1/audio/speech"
        payload = dict(input=text, voice=voice, model=model, response_format="wav")
    elif kind == "elevenlabs":
        url = "https://api.elevenlabs.io/v1/text-to-speech/" + urllib.parse.quote(voice, safe="")
        if timing is not None:
            url += "/with-timestamps"
            path = "audio_base64"
        header, token = "xi-api-key", key
        payload = dict(text=text, model_id=model)
    elif kind == "google":
        url = "https://texttospeech.googleapis.com/v1/text:synthesize"
        header, token, path = "x-goog-api-key", key, "audioContent"
        payload = dict(input=dict(text=text), voice=dict(name=voice, languageCode=p["language"]),
                       audioConfig=dict(audioEncoding="LINEAR16"))
    elif kind == "custom":
        url, header, path = p["url"], p["header"], p["response"]
        token = token if p["bearer"] else key
        payload = expand(p["body"], dict(text=text, model=model, voice=voice, language=p["language"]))
    else:
        raise ValueError()
    headers = {"Content-Type": "application/json"}
    if key:
        headers[header] = token
    req = urllib.request.Request(url, data=json.dumps(payload, ensure_ascii=False).encode(), headers=headers)
    try:
        with urllib.request.build_opener(NoRedirect).open(req, timeout=90) as resp:
            data = resp.read(LIMIT + 1)
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"Speech service returned HTTP {e.code}. Check the key, model, voice and quota.") from None
    except (urllib.error.URLError, OSError):
        raise RuntimeError("Speech service unreachable. Check the URL and connection.") from None
    if not data or len(data) > LIMIT:
        raise RuntimeError("Empty or oversized speech response.")
    if path:
        item = json.loads(data)
        if timing is not None and isinstance(item, dict):
            timing.extend(boundaries(item))
        for part in path.split("."):
            item = item[int(part)] if isinstance(item, list) else item[part]
        data = base64.b64decode(item, validate=True)
    return data


def normalize(data, dest, pace):
    if data[:4] not in (b"RIFF", b"OggS", b"fLaC", b"FORM", b"\x1aE\xdf\xa3") and not (
            data.startswith(b"ID3") or data.startswith(b"\xff") or data[4:8] == b"ftyp"):
        raise RuntimeError("Speech service did not return a supported audio file. Check the response mapping.")
    subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-y", "-protocol_whitelist", "pipe",
                    "-i", "pipe:0", "-map", "0:a:0", "-t", "601", "-ac", "1", "-ar", "24000",
                    "-af", f"atempo={pace}", "-c:a", "pcm_s16le", str(dest)],
                   input=data, check=True, capture_output=True, timeout=60)


def narrate(episode, profile, pace, fit=False, root=ROOT):
    if not .5 <= pace <= 2:
        raise ValueError()
    for name in [episode["id"], *(s["id"] for s in episode["scenes"])]:
        if not re.fullmatch(r"[\w-]{1,160}", name):
            raise ValueError()
    folder = root / "public" / "audio" / episode["id"]
    folder.mkdir(parents=True, exist_ok=True)
    for s in episode["scenes"]:
        text = (s.get("speechText") or s.get("narration") or "").strip()
        if not text:
            raise RuntimeError("Missing spoken text.")
        fingerprint = json.dumps([profile["id"], text, pace]).encode()
        dest = folder / (s["id"] + "-" + hashlib.sha256(fingerprint).hexdigest()[:20] + ".wav")
        sidecar = dest.with_suffix(".words.json")
        if not dest.exists():
            print("[tts] " + s["id"] + " -> " + profile["kind"], flush=True)
            with tempfile.TemporaryDirectory(dir=folder) as d:
                parts, timings, elapsed = [], [], 0.0
                for i, part in enumerate(chunk_text(text, 1000)):
                    output = Path(d) / f"{i}.wav"
                    cues = []
                    normalize(synth(profile, part, cues), output, pace)
                    if cues and len(cues) == len(part.split()):
                        timings.extend((elapsed + a/pace, elapsed + b/pace) for a, b in cues)
                        elapsed += ffprobe_duration(output)
                    parts.append(output)
                final = Path(d) / "take.wav"
                concat_wavs(parts, final)
                duration = ffprobe_duration(final)
                if not math.isfinite(duration) or duration <= 0:
                    raise ValueError()
                if timings and len(timings) == len(text.split()):
                    sidecar.write_text(json.dumps(timings), encoding="utf-8")
                final.replace(dest)
        seconds = ffprobe_duration(dest)
        s.pop("captions", None)
        if sidecar.exists():
            times = json.loads(sidecar.read_text(encoding="utf-8"))
            captions = display_words(s.get("narration") or text, times, seconds)
            if captions:
                s["captions"] = captions
        s.update(audioFile=dest.relative_to(root / "public").as_posix(),
                 voiceSeconds=seconds, durationSec=round(seconds + .35, 2))
    if fit:
        fit_voice(episode, root, ffprobe_duration)


if __name__ == "__main__":
    try:
        request = json.load(sys.stdin)
        path = Path(sys.argv[1])
        episode = json.loads(path.read_text(encoding="utf-8"))
        narrate(episode, request["profile"], request["pace"], request["fit"])
        path.write_text(json.dumps(episode, ensure_ascii=False, indent=2), encoding="utf-8")
    except Exception as e:
        # Provider response bodies, header values and URLs may include secrets.
        if isinstance(e, RuntimeError) and str(e).startswith(("Speech service ", "Empty or oversized", "Missing spoken text")):
            sys.exit(str(e))
        sys.exit("Voice generation failed. Check the voice settings, response format and FFmpeg installation.")
