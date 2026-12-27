"""Render the five studio projects and assemble motion excerpts at their native speed."""
import argparse
import json
import subprocess

from render_episode import ROOT, render_format

# Each excerpt is in seconds on its own scene's clock. Keep transitions out of the cuts.
CUTS = [("engineering", 1.2, 4.2), ("atlas", 2.8, 5.8), ("science", 2.8, 5.8),
        ("finance", 3.3, 6.3), ("product", 4.5, 7.5)]


def build(quality, concurrency):
    project = {"id": "sunny-explainers", "fps": 30, "quality": quality, "format": "16x9",
               "title": "Sunny Studio · Explainers", "animation": "preset", "scenes": []}
    folder = ROOT / "out" / project["id"]
    folder.mkdir(exist_ok=True, parents=True)
    for name, start, end in CUTS:
        original = ROOT / "episodes" / f"explainer-{name}.json"
        scene, = json.loads(original.read_text(encoding="utf-8"))["scenes"]
        if not scene["motionCode"].get("spatial") or scene["id"] != name or end > scene["durationSec"]:
            raise ValueError(f"Rebuild the {name} example first.")
        # A complete caption for every excerpt, independent of the longer template narration.
        scene["narration"] = {
            "engineering": "One turn drives two.",
            "atlas": "Shipping routes converge in narrow passages.",
            "science": "A prism separates white light.",
            "finance": "Compound returns build on prior growth.",
            "product": "Six layers. One focus.",
        }[name]
        project["scenes"].append(scene)
    source = folder / "project.json"
    source.write_text(json.dumps(project, indent=2), encoding="utf-8")
    render_format(source, project, "16x9", concurrency, None, False)
    highlights(project, folder)


def highlights(project, folder):
    timeline, offset = [], 0
    for (name, start, end), scene in zip(CUTS, project["scenes"]):
        a, b = offset + round(start * 30), offset + round(end * 30)
        timeline.append(f"[0:v]trim=start_frame={a}:end_frame={b},setpts=PTS-STARTPTS[{name}]")
        offset += round(scene["durationSec"]*30)
    timeline.append("".join(f"[{name}]" for name, *_ in CUTS) + f"concat=n={len(CUTS)}:v=1:a=0[cut]")
    video = ROOT / "out" / "sunny-explainers-16x9.mp4"
    target = folder / "highlights.mp4"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(video),
                    "-filter_complex", ";".join(timeline), "-map", "[cut]", "-c:v", "libx264",
                    "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(target)], check=True)
    print(target)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--quality", type=int, default=720, choices=[480, 720, 1080, 2160])
    parser.add_argument("--concurrency", type=int, default=2, choices=range(1, 9))
    args = parser.parse_args()
    build(args.quality, args.concurrency)
