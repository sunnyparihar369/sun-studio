"""Fit complete takes to a frame budget. Preserve the original voice files."""
import math
import subprocess
from pathlib import Path


def fit_voice(episode, root, probe):
    scenes = episode["scenes"]
    fps = episode["fps"]
    target = round(episode["duration"] * fps)
    paths = [Path(root) / "public" / s["audioFile"] for s in scenes]
    raw = [probe(p) for p in paths]
    if not all(math.isfinite(d) and d > 0 for d in raw):
        raise ValueError("Voice take is empty.")
    spoken = sum(raw)
    count = len(raw)
    words = sum(len(s["speechText"].split()) for s in scenes)
    stats = {"seconds": round(spoken, 3), "words": words, "rate": round(words / spoken, 3),
             "target": episode["duration"], "fits": False}
    episode["voiceFit"] = stats
    # Budget pauses between sentences first, then make small pitch-preserving adjustments.
    spare = (episode["duration"] - spoken) / count
    pause = min(.48, max(.16, spare))
    tempo = spoken / (episode["duration"] - pause * count)
    stats["tempo"] = round(tempo, 5)
    if tempo < .86 or tempo > 1.15:
        return False
    files = paths
    durations = raw
    if abs(tempo - 1) > .001:
        files = []
        for path in paths:
            output = path.with_name(f"{path.stem}-fit-{round(tempo * 1000000)}.wav")
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(path),
                            "-af", f"apad=pad_dur=0.05,atempo={tempo:.6f}", str(output)],
                           check=True, capture_output=True)
            files.append(output)
        durations = [probe(p) for p in files]
    minimum = [max(15, math.ceil(d * fps) + 1) for d in durations]
    free = target - sum(minimum)
    if free < 0 or free > .55 * count * fps:
        return False
    for i, (s, path, frames, seconds) in enumerate(zip(scenes, files, minimum, durations)):
        frames += (i + 1) * free // count - i * free // count
        s["durationSec"] = frames / fps
        s["voiceSeconds"] = seconds
        if s.get("captions") and abs(tempo - 1) > .001:
            for word in s["captions"]:
                word["start"] /= tempo
                word["end"] = min(word["end"] / tempo, seconds)
        s["audioFile"] = path.relative_to(Path(root) / "public").as_posix()
    stats["fits"] = True
    return True
