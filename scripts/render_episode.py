"""RAM-safe scene-by-scene Remotion renderer + FFmpeg YouTube mastering + QA contact sheet.

Designed for laptops with ~8 GB RAM (defaults to --concurrency=2).
Validate every clip before reuse, including those outside a requested scene.

Usage:
    python scripts/render_episode.py episodes/sample-petrol-pump.json --format 16x9
    python scripts/render_episode.py episodes/sample-petrol-pump.json --format 9x16 --scene s04-waterfall
    python scripts/render_episode.py episodes/sample-petrol-pump.json --format both
"""

from __future__ import annotations

import argparse
import hashlib
import shutil
import json
import math
import subprocess
import tempfile
import re
import sys
from mix_episode import mix_track
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

COMP_MAP = {
    "16x9": "FinanceEpisode16x9",
    "9x16": "FinanceShort9x16",
}


def run(cmd: list[str]) -> None:
    print("  >", " ".join(cmd))
    subprocess.run(cmd, cwd=ROOT, check=True)


def render_batch(jobs, props, comp_id, concurrency, work_dir):
    """Only stage assets referenced by the current job. Skip startup on a warm cache."""
    if not jobs:
        return
    with tempfile.TemporaryDirectory(dir=work_dir, prefix="batch-") as tmp:
        staging = Path(tmp) / "public"
        staging.mkdir()
        public = (ROOT / "public").resolve()
        for item in {name for job in jobs for name in job["assets"]}:
            source = (public / item).resolve()
            dest = staging / source.relative_to(public)
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, dest)
        manifest = Path(tmp) / "render.json"
        manifest.write_text(json.dumps(dict(jobs=jobs, props=str(props), compositionId=comp_id,
                                             concurrency=concurrency, publicDir=str(staging),
                                             spatial=any(job["spatial"] for job in jobs))), encoding="utf-8")
        run(["node", "scripts/render-worker.mjs", str(manifest)])


def render_format(
    ep_path: Path,
    episode: dict,
    fmt: str,
    concurrency: int,
    only_scene: str | None,
    force: bool,
    reuse: bool = False,
) -> Path:
    if only_scene and not any(s["id"] == only_scene for s in episode["scenes"]):
        raise ValueError(f"Unknown scene: {only_scene}")
    comp_id = COMP_MAP[fmt]
    fps = int(episode.get("fps", 30))
    work_dir = ROOT / "out" / episode["id"] / fmt
    scenes_dir = work_dir / "scenes"
    scenes_dir.mkdir(parents=True, exist_ok=True)

    props_file = work_dir / "props.json"
    # Keep mouth cues and captions in the visual fingerprint. Audio is mixed separately.
    visual = {k: v for k, v in episode.items() if k not in ("bgmFile", "bgmVolume", "scenes")}
    visual["scenes"] = [{k: v for k, v in s.items() if k not in
                         ("sfx", "voiceOffset", "audioFile", "voiceSeconds")} for s in episode["scenes"]]
    props_file.write_text(json.dumps({"episode": visual}, ensure_ascii=False), encoding="utf-8")
    jobs = []

    # Compute frame ranges for each scene inside the full composition timeline.
    cursor = 0
    durations = []
    clip_paths: list[Path] = []
    audio = bool(episode.get("bgmFile") or any(s.get("audioFile") or s.get("sfx") for s in episode["scenes"]))
    # Progress and chapter headers depend on the complete sequence. Invalidate
    # the other clips too if their on-screen timeline or music position changes.
    timeline = [(s["durationSec"], s["chapter"]) for s in episode["scenes"]]
    globals_ = {k: v for k, v in visual.items() if k not in ("id", "scenes", "title")}
    source = hashlib.sha256()
    for code in sorted((ROOT / "src").rglob("*.ts*")):
        source.update(code.read_bytes())
    for module in sorted((ROOT / "src").rglob("*.mjs")):
        source.update(module.read_bytes())
    cache = ROOT / "out" / "scene-cache"
    cache.mkdir(exist_ok=True)
    for scene in visual["scenes"]:
        frames = max(15, math.floor(float(scene["durationSec"]) * fps + 0.5))
        start_f = cursor
        end_f = cursor + frames - 1
        cursor += frames
        durations.append(frames / fps)

        clip_path = scenes_dir / f"{scene['id']}.mp4"
        clip_paths.append(clip_path)

        refresh = force or only_scene == scene["id"]
        media = []
        motion = scene.get("motionCode")
        if motion:
            if motion.get("assets") or not re.fullmatch("[a-f0-9]{64}", motion["hash"]):
                raise ValueError("Choose a code-only animation. Legacy image takes cannot be rendered.")
            media.append("motion/" + motion["hash"] + ".json.gz")
        image = (scene.get("data") or {}).get("imageSrc")
        if image:
            media.append(image)
        public = (ROOT / "public").resolve()
        assets = []
        for name in media:
            asset = (public / name).resolve()
            asset.relative_to(public)
            assets.append(hashlib.sha256(asset.read_bytes()).hexdigest())
        signature = ["silent-v2", source.hexdigest(), fmt, fps, timeline, globals_, start_f, assets,
                     {k: v for k, v in scene.items() if k not in ("locked", "id")}]
        key = hashlib.sha256(json.dumps(signature, sort_keys=True).encode()).hexdigest()
        cached = cache / (key + ".mp4")
        if not refresh and cached.is_file():
            print(f"[render] Reusing {scene['id']}")
            shutil.copyfile(cached, clip_path)
            continue
        print(f"\n[render] {fmt} | {scene['id']} | frames {start_f}-{end_f} ({frames}f)")
        jobs.append(dict(id=scene["id"], assets=media, output=str(clip_path), cached=str(cached),
                         range=[start_f, end_f], spatial=bool((motion or {}).get("spatial")
                         or scene.get("style") == "hd-2d")))

    render_batch(jobs, props_file, comp_id, concurrency, work_dir)

    # Ensure every clip exists before stitching.
    missing = [p.name for p in clip_paths if not p.exists()]
    if missing:
        raise FileNotFoundError(f"Missing rendered scene clips for {fmt}: {missing}")

    concat_list = work_dir / "concat.txt"
    concat_list.write_text(
        "\n".join(f"file '{p.resolve().as_posix()}'\nduration {seconds:.9f}"
                  for p, seconds in zip(clip_paths, durations)),
        encoding="utf-8",
    )

    raw_mp4 = work_dir / "stitched.mp4"
    print(f"\n[concat] {fmt} -> {raw_mp4.name}")
    # Join pictures by their exact frame lengths. Never let AAC encoder padding
    # push subsequent scenes off the video clock.
    run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_list), "-map", "0:v", "-c:v", "copy", str(raw_mp4)])

    final_mp4 = ROOT / "out" / f"{episode['id']}-{fmt}.mp4"
    if audio:
        track = work_dir / "audio.pcm"
        mix_track(track, ROOT / "public", episode, durations, fps)
        print(f"\n[master] {fmt} loudness -> -14 LUFS ({final_mp4.name})")
        run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(raw_mp4),
                "-f", "s16le", "-ar", "48000", "-ac", "2", "-i", str(track),
                "-map", "0:v", "-map", "1:a",
                "-c:v",
                "copy",
                "-af",
                f"loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,apad,atrim=end_sample={round(sum(durations)*48000)},asetpts=N/SR/TB",
                "-ar", "48000",
                "-c:a",
                "aac",
                "-b:a",
                "192k",
                "-movie_timescale", "48000",
                "-movflags",
                "+faststart",
                str(final_mp4),
            ]
        )
        track.unlink()
    else:
        print(f"\n[master] {fmt} (silent draft, no audio tracks yet) -> {final_mp4.name}")
        run(["ffmpeg", "-y", "-i", str(raw_mp4), "-c", "copy", "-movflags", "+faststart", str(final_mp4)])

    # Generate QA contact sheet (1 frame per scene midpoint) for quick visual review.
    mid_frames_dir = work_dir / "qa_frames"
    mid_frames_dir.mkdir(exist_ok=True)
    for old in mid_frames_dir.glob("*.png"):
        old.unlink()

    t_cursor = 0.0
    for idx, scene in enumerate(episode["scenes"], start=1):
        mid = t_cursor + durations[idx - 1] * 0.55
        t_cursor += durations[idx - 1]
        out_png = mid_frames_dir / f"{idx:02d}-{scene['id']}.png"
        subprocess.run(
            ["ffmpeg", "-y", "-ss", f"{mid:.2f}", "-i", str(final_mp4), "-frames:v", "1", str(out_png)],
            capture_output=True,
            check=True,
        )

    n = len(episode["scenes"])
    cols = min(3, n) if fmt == "16x9" else min(4, n)
    rows = math.ceil(min(n, 12) / cols)
    tile_w = 640 if fmt == "16x9" else 360
    grid_path = work_dir / "qa-grid.png"
    # Cross-platform contact sheet via ordered inputs -> concat -> tile.
    pngs = sorted(mid_frames_dir.glob("*.png"), key=lambda p: int(p.stem.split("-")[0]))
    if n > 12:
        pngs = [pngs[round(i * (n - 1) / 11)] for i in range(12)]
    if pngs:
        inputs: list[str] = []
        for p in pngs:
            inputs.extend(["-i", str(p)])
        # Build concat filter of scaled frames, then tile.
        scale_parts = [f"[{i}:v]scale={tile_w}:-1[v{i}]" for i in range(len(pngs))]
        concat_inputs = "".join(f"[v{i}]" for i in range(len(pngs)))
        fc = ";".join(scale_parts) + f";{concat_inputs}concat=n={len(pngs)}:v=1:a=0,tile={cols}x{rows}"
        run(["ffmpeg", "-y", *inputs, "-filter_complex", fc, "-frames:v", "1", str(grid_path)])

    print(f"\nDONE: {final_mp4}")
    print(f"QA GRID: {grid_path}")
    return final_mp4


def main() -> int:
    parser = argparse.ArgumentParser(description="RAM-safe scene-by-scene Remotion renderer + FFmpeg master.")
    parser.add_argument("episode", help="Path to episode JSON")
    parser.add_argument("--format", choices=["16x9", "9x16", "both"], default="16x9")
    parser.add_argument("--concurrency", type=int, default=2, help="Remotion browser concurrency (1-2 for 8GB RAM)")
    parser.add_argument("--scene", help="Re-render only one scene id and re-stitch")
    parser.add_argument("--force", action="store_true", help="Re-render all scenes")
    parser.add_argument("--reuse", action="store_true", help="Compatibility flag. Fingerprints are always checked.")
    args = parser.parse_args()

    ep_path = Path(args.episode)
    if not ep_path.is_absolute():
        ep_path = ROOT / ep_path
    episode = json.loads(ep_path.read_text(encoding="utf-8"))

    formats = ["16x9", "9x16"] if args.format == "both" else [args.format]
    for fmt in formats:
        render_format(ep_path, episode, fmt, args.concurrency, args.scene, args.force, args.reuse)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
