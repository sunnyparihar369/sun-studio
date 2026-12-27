"""Import one local recording. Read and normalize audio without using a network."""
import re
import sys
from tts_profile import normalize, ffprobe_duration, ROOT

if __name__ == "__main__":
    key = sys.argv[1]
    if not re.fullmatch("[a-f0-9-]{36}", key):
        sys.exit("Invalid recording identifier.")
    target = ROOT / "public" / "audio" / "recordings" / (key + ".wav")
    try:
        data = sys.stdin.buffer.read(16 * 1024 * 1024 + 1)
        if len(data) > 16 * 1024 * 1024:
            sys.exit("Choose a recording up to 16 MB.")
        normalize(data, target, 1)
        if not 0 < ffprobe_duration(target) <= 600:
            raise ValueError()
    except Exception:
        target.unlink(missing_ok=True)
        sys.exit("Use a valid WAV, MP3, FLAC, M4A, WebM or Ogg recording up to 10 minutes.")
