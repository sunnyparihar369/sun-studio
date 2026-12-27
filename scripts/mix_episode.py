"""Assemble audio independently, anchored to the same frame clock as the player."""
import math
from pathlib import Path
import subprocess
import tempfile

RATE = 48000


def asset(public, name):
    path = (public / name).resolve()
    if not path.is_relative_to(public.resolve()) or not path.is_file():
        raise ValueError("Missing or invalid audio input")
    return str(path)


def mix_track(dest, public, episode, durations, fps):
    def samples(sec):
        return round(math.floor(float(sec) * fps + .5) * RATE / fps)

    bgm = episode.get("bgmFile")
    with tempfile.TemporaryDirectory(dir=dest.parent) as temp, dest.open("wb") as track:
        bed = Path(temp) / "bed.raw"
        raw = ["-f", "s16le", "-ar", str(RATE), "-ac", "2"]
        if bgm:
            subprocess.run(["ffmpeg", "-v", "error", "-stream_loop", "-1", "-i", asset(public, bgm),
                            "-t", str(sum(durations)), *raw, str(bed)], check=True)
        start = 0
        for scene, sec in zip(episode["scenes"], durations, strict=True):
            length = samples(sec)
            inputs, filters = [], []
            voice = scene.get("audioFile")

            def append(args, effects):
                i = len(filters)
                inputs.extend(args)
                filters.append(f"[{i}:a]aresample={RATE},aformat=channel_layouts=stereo,{effects}[a{i}]")

            if bgm:
                gain = float(episode.get("bgmVolume", .08)) * (.55 if voice else 1)
                append([*raw, "-ss", str(start / RATE), "-t", str(sec), "-i", str(bed)], f"volume={gain}")
            if voice:
                offset = max(0, samples(scene.get("voiceOffset", 0)))
                append(["-i", asset(public, voice)], f"atrim=start_sample={offset},asetpts=PTS-STARTPTS")
            for cue in scene.get("sfx") or []:
                delay = max(0, samples(cue["atSec"]))
                if delay >= length:
                    continue
                gain = float(cue.get("volume", .45))
                mix = []
                if cue.get("effect"):
                    if voice:
                        gain *= .48
                    if cue.get("bed"):
                        mix.append("afade=t=in:d=0.12")
                    fade = min((length - delay) / RATE, .24 if cue.get("bed") else .05)
                    mix.append(f"afade=t=out:st={max(0, (length-delay)/RATE-fade)}:d={fade}")
                mix.extend([f"volume={gain}", f"adelay={delay}S:all=1"])
                append(["-i", asset(public, cue["file"])], ",".join(mix))
            if filters:
                streams = "".join(f"[a{i}]" for i in range(len(filters)))
                master = f"{streams}amix=inputs={len(filters)}:normalize=0,apad,atrim=end_sample={length}[out]"
                subprocess.run(["ffmpeg", "-v", "error", "-nostdin", *inputs, "-filter_complex",
                                ";".join([*filters, master]), "-map", "[out]", *raw, "pipe:1"],
                               stdout=track, check=True)
            else:
                track.write(bytes(length * 4))
            start += length
            if track.tell() != start * 4:
                raise RuntimeError("Audio timeline does not match video.")
