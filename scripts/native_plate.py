"""Opt-in native scene rendering. Only CLI arguments may select trusted projects."""
import json
import os
import shutil
import subprocess
from pathlib import Path


def inputs(episode, projects, plates, fframes=()):
    ids = {s["id"] for s in episode["scenes"]}
    choices = {}
    for native, args in [(True, projects), (False, plates), ("fframes", fframes)]:
        for choice in args:
            name, _, location = choice.partition("=")
            src = Path(location).resolve()
            if name not in ids or name in choices or not src.is_file():
                raise ValueError("Supply one existing file per unique scene ID using sceneID=path")
            if native == "fframes":
                if (os.name == "nt" and src.suffix.lower() != ".exe") or not os.access(src, os.X_OK):
                    raise ValueError("Supply a trusted executable built with the FFrames cli feature")
            elif native and src.suffix.lower() != ".json":
                raise ValueError("Expected a trusted Bloodshot project JSON")
            if not native and src.suffix.lower() not in (".mp4", ".mov"):
                raise ValueError("Use an MP4 or MOV plate")
            choices[name] = (native, src)
    return choices


def render(source, output, fps, frames, size, cwd):
    native, src = source
    if native == "fframes":
        temp = output.with_suffix(".fframes.mp4")
        temp.unlink(missing_ok=True)
        subprocess.run([str(src), "render", "--output", str(temp)], cwd=src.parent, check=True)
        src = temp
    elif native:
        exe = shutil.which(os.environ.get("BLOODSHOT_CLI", "bloodshot"))
        if not exe:
            raise ValueError("Install a Bloodshot CLI or set BLOODSHOT_CLI to its executable.")
        temp = output.with_suffix(".native.mp4")
        subprocess.run([exe, "project", "render", str(src), "--no-audio", "-o", str(temp)],
                       cwd=src.parent, check=True)
        src = temp
    video_only = ["-protocol_whitelist", "file,pipe", "-format_whitelist", "mov,mp4,m4a,3gp,3g2,mj2"]
    def probe(file):
        return json.loads(subprocess.check_output([
            "ffprobe", "-v", "error", *video_only, "-select_streams", "V:0", "-show_entries",
            "stream=width,height,duration,nb_frames", "-of", "json", str(file)], cwd=cwd))["streams"][0]
    width, height = size
    original = probe(src)
    if abs(float(original["duration"]) * fps - frames) > 1.01:
        raise ValueError(f"Match the scene duration ({frames} frames at {fps} fps) before importing {src.name}.")
    filters = (f"fps={fps},scale={width}:{height}:force_original_aspect_ratio=decrease:out_range=full:out_color_matrix=bt601,"
               f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,setsar=1,tpad=stop_mode=clone:stop=2")
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-y", *video_only, "-i", str(src),
                    "-map", "0:V:0", "-vf", filters, "-an", "-frames:v", str(frames), "-c:v",
                    "libx264", "-crf", "14", "-pix_fmt", "yuvj420p", "-colorspace", "bt470bg",
                    "-color_range", "pc", "-video_track_timescale", "90000", str(output)], check=True, cwd=cwd)
    if int(probe(output)["nb_frames"]) != frames:
        raise ValueError("Native plate frame count differs from the scene.")
