"""RAM-safe scene-by-scene Remotion renderer + FFmpeg YouTube mastering + QA contact sheet.

Designed for laptops with ~8 GB RAM (automatic worker count).
Validate every clip before reuse, including those outside a requested scene.

Usage:
    python scripts/render_episode.py episodes/sample-petrol-pump.json --format 16x9
    python scripts/render_episode.py episodes/sample-petrol-pump.json --format 9x16 --scene s04-waterfall
    python scripts/render_episode.py episodes/sample-petrol-pump.json --format both
"""

from __future__ import annotations

import argparse
from time import perf_counter
import os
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


def hardware_encoder(size):
    """Probe a real encode. Listing codecs alone doesn't establish driver support."""
    codecs = [
        ["h264_nvenc", "-preset", "p5", "-rc", "constqp", "-qp", "16"],
        ["h264_amf", "-quality", "quality", "-rc", "cqp", "-qp_i", "16", "-qp_p", "17"],
        ["h264_qsv", "-global_quality", "17"],
        ["h264_videotoolbox", "-allow_sw", "0", "-q:v", "80"],
    ]
    for codec in codecs:
        flags = ["-pix_fmt", "yuv420p", "-c:v", *codec]
        try:
            result = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-f", "lavfi",
                                     "-i", f"color=s={size}:r=30", "-frames:v", "3", "-an",
                                     *flags, "-f", "null", "-"], capture_output=True, timeout=10)
            if result.returncode == 0:
                print(f"[render] Hardware encoder · {codec[0]}")
                return flags
        except (OSError, subprocess.TimeoutExpired):
            continue
    print("[render] No working hardware encoder, using software H.264")
    return None


def shot_local(scene):
    """Opaque cut scenes cover the time-dependent grid and chapter bar."""
    return bool(scene.get("film") and scene.get("art") and scene.get("transition") == "cut"
                and re.fullmatch(r"#[a-fA-F0-9]{6}", scene["art"].get("background", "")))


def render_batch(jobs, props, comp_id, concurrency, work_dir, encoder=None):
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
        manifest.write_text(json.dumps(dict(jobs=jobs, props=str(props), compositionId=comp_id, encoder=encoder,
                                             gpu=os.getenv("SUN_STUDIO_GPU", "auto"),
                                             backend=os.getenv("SUN_STUDIO_BACKEND", "auto"),
                                             tune=os.getenv("SUN_STUDIO_TUNE") == "1",
                                             profile=str(work_dir / "worker.json"),
                                             concurrency=concurrency, publicDir=str(staging),
                                             spatial=any(job["spatial"] for job in jobs))), encoding="utf-8")
        # Only the Studio subprocess supplies this private pipe. No socket or external RPC.
        channel = os.environ.get("SUN_RENDER_CHANNEL")
        if channel:
            print(f"[studio-batch {channel}] {manifest}", flush=True)
            response = sys.stdin.readline().strip()
            if response == "done":
                return
            if response != "retry":
                raise RuntimeError("Render session closed")
            print("[render] Restarting in a fresh worker")
        run(["node", "scripts/render-worker.mjs", str(manifest)])


def render_format(
    ep_path: Path,
    episode: dict,
    fmt: str,
    concurrency: int,
    only_scene: str | None,
    force: bool,
    reuse: bool = False,
    plates=None,
    encoder=None,
) -> Path:
    if only_scene and not any(s["id"] == only_scene for s in episode["scenes"]):
        raise ValueError(f"Unknown scene: {only_scene}")
    started = perf_counter()
    profile = {"format": fmt, "hits": 0, "timingsMs": {}}
    last = started

    def checkpoint(stage):
        nonlocal last
        now = perf_counter()
        profile["timingsMs"][stage] = round((now - last) * 1000, 2)
        last = now

    comp_id = COMP_MAP[fmt]
    fps = int(episode.get("fps", 30))
    suffix = "-native" if plates else ""
    work_dir = ROOT / "out" / episode["id"] / (fmt + suffix)
    scenes_dir = work_dir / "scenes"
    scenes_dir.mkdir(parents=True, exist_ok=True)

    props_file = work_dir / "props.json"
    # Keep mouth cues and captions in the visual fingerprint. Audio is mixed separately.
    visual = {k: v for k, v in episode.items() if k not in ("bgmFile", "bgmVolume", "scenes")}
    visual["scenes"] = [{k: v for k, v in s.items() if k not in
                         ("sfx", "voiceOffset", "audioFile", "voiceSeconds")} for s in episode["scenes"]]
    mode = visual.pop("renderMode", "live")
    visual.pop("refinement", None)
    modes = ("live", "draft", "production", "cinematic", "ultra")
    if mode not in modes:
        raise ValueError("Unknown motion quality")
    for item in visual["scenes"]:
        if item.get("motionCode"):
            # Only visual data affects the frame cache. Review notes, AI prompts,
            # retry counts and source edits with an identical track are metadata.
            track = item["motionCode"]
            chosen = track.get("renderMode", mode)
            if chosen not in modes:
                raise ValueError("Unknown motion quality")
            keys = ("hash", "frames", "spatial", "assets", "models")
            item["motionCode"] = {k: track[k] for k in keys if k in track}
            cuts = ((track.get("analysis") or {}).get("audit") or {}).get("cutFrames", [])
            item["motionCode"].update(renderMode=chosen, analysis={"audit": {"cutFrames": cuts}})
    props_file.write_text(json.dumps({"episode": visual}, ensure_ascii=False), encoding="utf-8")
    jobs = []
    scheduled, duplicates = set(), []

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
    for extra in ["package-lock.json", "scripts/render-worker.mjs", "scripts/fast-stage.mjs",
                  "scripts/encode-frames.mjs", "scripts/render-policy.mjs", "studio/graphics.mjs"]:
        path = ROOT / extra
        if path.is_file():
            source.update(path.read_bytes())
    revision = source.hexdigest()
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
        if plates and scene["id"] in plates:
            from native_plate import render
            height = episode.get("quality", 1080)
            width = {480: 854, 720: 1280, 1080: 1920, 2160: 3840}[height]
            size = (width, height) if fmt == "16x9" else (height, width)
            render(plates[scene["id"]], clip_path, fps, frames, size, ROOT)
            continue

        refresh = force or only_scene == scene["id"]
        media = []
        motion = scene.get("motionCode")
        if motion:
            if motion.get("assets") or not re.fullmatch("[a-f0-9]{64}", motion["hash"]):
                raise ValueError("Choose a code-only animation. Legacy image takes cannot be rendered.")
            media.append("motion/" + motion["hash"] + ".json.gz")
            for model in motion.get("models", []):
                if not re.fullmatch("[a-f0-9]{64}", model):
                    raise ValueError("Invalid imported GLB ID")
                media.append("models/" + model + ".glb")
        image = (scene.get("data") or {}).get("imageSrc")
        if image:
            media.append(image)
        public = (ROOT / "public").resolve()
        assets = []
        for name in media:
            asset = (public / name).resolve()
            asset.relative_to(public)
            assets.append(hashlib.sha256(asset.read_bytes()).hexdigest())
        independent = shot_local(scene)
        context = [episode.get("quality", 1080)] if independent else [timeline, globals_, start_f]
        signature = ["silent-v4", os.getenv("SUN_STUDIO_GPU", "auto"), encoder, revision, fmt, fps,
                     os.getenv("SUN_STUDIO_BACKEND", "auto"), context, assets,
                     {k: v for k, v in scene.items() if k not in ("locked", "id")}]
        key = hashlib.sha256(json.dumps(signature, sort_keys=True).encode()).hexdigest()
        cached = cache / (key + ".mp4")
        if not refresh and cached.is_file():
            profile["hits"] += 1
            print(f"[render] Reusing {scene['id']}")
            shutil.copyfile(cached, clip_path)
            continue
        if cached in scheduled:
            duplicates.append((cached, clip_path))
            print(f"[render] Sharing identical scene {scene['id']}")
            continue
        scheduled.add(cached)
        print(f"\n[render] {fmt} | {scene['id']} | frames {start_f}-{end_f} ({frames}f)")
        if motion and motion["renderMode"] != "live":
            print(f"[render] Motion sampling · {motion['renderMode']}")
        jobs.append(dict(id=scene["id"], assets=media, output=str(clip_path), cached=str(cached),
                         local=independent, revision=revision, index=len(clip_paths) - 1,
                         range=[start_f, end_f], spatial=bool((motion or {}).get("spatial")
                         or scene.get("style") == "hd-2d")))

    checkpoint("prepare")
    worker = work_dir / "worker.json"
    worker.unlink(missing_ok=True)
    try:
        render_batch(jobs, props_file, comp_id, concurrency, work_dir, encoder)
    except subprocess.CalledProcessError:
        if not encoder:
            raise
        print("[render] Hardware pipeline failed, retrying the format with software encoding.")
        return render_format(ep_path, episode, fmt, concurrency, only_scene, force, reuse, plates)

    for cached, destination in duplicates:
        shutil.copyfile(cached, destination)
    profile["shared"] = len(duplicates)
    checkpoint("render")
    profile.update(frames=cursor, rendered=len(jobs))
    if worker.is_file():
        profile["worker"] = json.loads(worker.read_text(encoding="utf-8"))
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
    if plates:
        # MP4 track timebases can differ across native and browser encoders.
        # Rebase timestamps on the shared frame clock instead of stream-copying.
        run(["ffmpeg", "-y", "-reinit_filter", "0", "-f", "concat", "-safe", "0", "-i", str(concat_list), "-map", "0:v",
             "-vf", f"settb=1/{fps},setpts=N", "-r", str(fps), "-c:v", "libx264",
             "-crf", "16", "-pix_fmt", "yuv420p", str(raw_mp4)])
        total = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0",
                                         "-show_entries", "stream=nb_frames", "-of", "csv=p=0", str(raw_mp4)])
        if int(total.strip().split(b",")[0]) != cursor:
            raise ValueError(f"Native edit has an unexpected frame count. Expected {cursor}.")
    else:
        run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(concat_list), "-map", "0:v", "-c:v", "copy", str(raw_mp4)])

    checkpoint("stitch")
    final_mp4 = ROOT / "out" / f"{episode['id']}-{fmt}{suffix}.mp4"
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

    checkpoint("master")
    mid_frames_dir = work_dir / "qa_frames"
    mid_frames_dir.mkdir(exist_ok=True)
    for old in mid_frames_dir.glob("*.png"):
        old.unlink()
    report = work_dir / "continuity.json"
    grid_path = work_dir / "qa-grid.png"
    report.unlink(missing_ok=True)
    if final_mp4.is_file():
        try:
            run(["node", "scripts/check-continuity.mjs", str(final_mp4), str(props_file), fmt, str(report),
                 str(mid_frames_dir / "frame-%d.png"), str(grid_path)])
            for idx, scene in enumerate(episode["scenes"], 1):
                (mid_frames_dir / f"frame-{idx}.png").replace(mid_frames_dir / f"{idx:02d}-{scene['id']}.png")
        except (subprocess.CalledProcessError, OSError):
            print("[review] Retrying the contact sheet with individual seeks.")
            for old in mid_frames_dir.glob("*.png"):
                old.unlink()
            report.unlink(missing_ok=True)
    if not report.is_file():
        if final_mp4.is_file():
            try:
                run(["node", "scripts/check-continuity.mjs", str(final_mp4), str(props_file), fmt, str(report)])
            except (subprocess.CalledProcessError, OSError):
                print("[review] Pixel review unavailable. Inspect the MP4 manually.")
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

    checkpoint("review")
    profile["totalMs"] = round((perf_counter() - started) * 1000, 2)
    (work_dir / "profile.json").write_text(json.dumps(profile, indent=2), encoding="utf-8")
    print("[profile]", profile["timingsMs"], "ms")
    print(f"\nDONE: {final_mp4}")
    print(f"QA GRID: {grid_path}")
    return final_mp4


def main() -> int:
    parser = argparse.ArgumentParser(description="RAM-safe scene-by-scene Remotion renderer + FFmpeg master.")
    parser.add_argument("episode", help="Path to episode JSON")
    parser.add_argument("--format", choices=["16x9", "9x16", "both"], default="16x9")
    parser.add_argument("--concurrency", type=int, choices=range(1, 17), default=0,
                        help="Override the automatic worker count (1 to 16)")
    parser.add_argument("--backend", choices=["auto", "remotion", "native"], default=os.getenv("SUN_STUDIO_BACKEND", "auto"))
    parser.add_argument("--tune", action="store_true", help="Benchmark safe worker counts on eligible GPU shots")
    parser.add_argument("--scene", help="Re-render only one scene id and re-stitch")
    parser.add_argument("--force", action="store_true", help="Re-render all scenes")
    parser.add_argument("--reuse", action="store_true", help="Compatibility flag. Fingerprints are always checked.")
    parser.add_argument("--bloodshot", action="append", default=[], metavar="ID=FILE", help="Render a trusted local Bloodshot project for one scene")
    parser.add_argument("--fframes", action="append", default=[], metavar="ID=EXE", help="Render a trusted local FFrames video executable for one scene")
    parser.add_argument("--plate", action="append", default=[], metavar="ID=FILE", help="Use an already rendered local MP4/MOV for one scene")
    parser.add_argument("--encoder", choices=["auto", "cpu"], default=os.getenv("SUN_STUDIO_ENCODER", "cpu"))
    parser.add_argument("--gpu", choices=["auto", "cpu"], default=os.getenv("SUN_STUDIO_GPU", "auto"))
    args = parser.parse_args()
    os.environ["SUN_STUDIO_GPU"] = args.gpu
    os.environ["SUN_STUDIO_BACKEND"] = args.backend
    if args.tune:
        os.environ["SUN_STUDIO_TUNE"] = "1"
        args.force = True

    ep_path = Path(args.episode)
    if not ep_path.is_absolute():
        ep_path = ROOT / ep_path
    episode = json.loads(ep_path.read_text(encoding="utf-8"))
    from native_plate import inputs
    choices = inputs(episode, args.bloodshot, args.plate, args.fframes)

    formats = ["16x9", "9x16"] if args.format == "both" else [args.format]
    for fmt in formats:
        h = episode.get("quality", 1080)
        w = {480: 854, 720: 1280, 1080: 1920, 2160: 3840}[h]
        size = f"{w}x{h}" if fmt == "16x9" else f"{h}x{w}"
        encoder = hardware_encoder(size) if args.encoder == "auto" else None
        render_format(ep_path, episode, fmt, args.concurrency, args.scene, args.force, args.reuse, choices, encoder)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
