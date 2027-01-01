"""Local cache tests with fake clips. No browser or network required."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import render_episode as renderer


class CacheTest(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.asset = self.root / "public" / "assets" / "example.png"
        self.asset.parent.mkdir(parents=True)
        self.asset.write_bytes(b"original")
        self.shots = []
        self.episode = {
            "id": "example",
            "fps": 30,
            "scenes": [
                {"id": "one", "durationSec": 1, "chapter": "Open",
                 "data": {"imageSrc": "assets/example.png"}},
                {"id": "two", "durationSec": 1, "chapter": "Close"},
            ],
        }

    def shot(self, jobs, *args):
        for job in jobs:
            self.shots.append(job["id"])
            data = "--frames={}-{}".format(*job["range"]).encode()
            Path(job["output"]).write_bytes(data)
            Path(job["cached"]).write_bytes(data)

    def test_sound_changes_need_no_new_picture(self):
        self.render()
        self.episode["bgmFile"] = "music.wav"
        self.episode["scenes"][0].update(audioFile="voice.wav", sfx=[{"file": "a.wav"}])
        with patch.object(renderer, "mix_track", lambda dest, *_: dest.touch()):
            self.render()
            self.assertEqual(self.shots, [])
            self.episode["bgmVolume"] = .1
            self.render()
            self.assertEqual(self.shots, [])

    def render(self, single=None):
        self.shots.clear()
        with patch.object(renderer, "ROOT", self.root), patch.object(renderer, "render_batch", self.shot), \
             patch.object(renderer, "run"), patch.object(renderer.subprocess, "run"):
            renderer.render_format(self.root / "example.json", self.episode, "16x9", 1, single, False)

    def test_motion_quality_only_invalidates_affected_programs(self):
        track = {"hash": "a" * 64, "frames": 30, "analysis": {"audit": {"cutFrames": []}}}
        folder = self.root / "public" / "motion"
        folder.mkdir()
        (folder / (track["hash"] + ".json.gz")).write_bytes(b"track")
        self.episode["scenes"][0]["motionCode"] = track
        self.render()
        self.episode["renderMode"] = "production"
        self.render()
        self.assertEqual(self.shots, ["one"])
        track["review"] = "Approved"
        self.episode["refinement"] = True
        self.render()
        self.assertEqual(self.shots, [])
        track["analysis"]["audit"]["cutFrames"].append(14)
        self.render()
        self.assertEqual(self.shots, ["one"])
        self.assertNotIn("renderMode", track)
        track["renderMode"] = "unbounded"
        with self.assertRaisesRegex(ValueError, "motion quality"):
            self.render()

    def test_edit_updates_timing_for_later_scenes(self):
        self.render()
        self.assertEqual(self.shots, ["one", "two"])
        self.render()
        self.assertEqual(self.shots, [])
        self.episode["scenes"][0]["durationSec"] = 2
        self.render()
        self.assertEqual(self.shots, ["one", "two"])
        clip = self.root / "out" / "example" / "16x9" / "scenes" / "two.mp4"
        self.assertEqual(clip.read_bytes(), b"--frames=60-89")

    def test_asset_replacement_and_scene_request(self):
        self.render()
        self.asset.write_bytes(b"replaced")
        self.render()
        self.assertEqual(self.shots, ["one"])
        self.render("two")
        self.assertEqual(self.shots, ["two"])
        with self.assertRaisesRegex(ValueError, "Unknown scene"):
            self.render("absent")

    def test_film_cut_cache_survives_earlier_timing_and_title_edits(self):
        one, two = self.episode["scenes"]
        two.update(film={"number": 1}, art={"background": "#142637"}, transition="cut")
        self.render()
        one.update(durationSec=2, chapter="A new opening")
        self.render()
        self.assertEqual(self.shots, ["one"])
        two.update(captions=[{"word": "word", "start": 0, "end": 1}])
        self.render()
        self.assertEqual(self.shots, ["two"])
        two["transition"] = "quick"
        self.render()
        one["durationSec"] = 3
        self.render()
        self.assertEqual(self.shots, ["one", "two"])

    def test_identical_opaque_cuts_render_once_within_a_batch(self):
        first = self.episode["scenes"][0]
        first.update(film={"number": 1}, art={"background": "#142637"}, transition="cut")
        self.episode["scenes"].append(dict(first, id="three"))
        self.render()
        self.assertEqual(self.shots, ["one", "two"])
        folder = self.root / "out" / "example" / "16x9" / "scenes"
        self.assertEqual((folder / "one.mp4").read_bytes(), (folder / "three.mp4").read_bytes())

    def test_fallback_if_hardware_encode_fails(self):
        def batch(jobs, *args):
            if args[-1]:
                raise renderer.subprocess.CalledProcessError(1, "ffmpeg")
            self.shot(jobs)
        with patch.object(renderer, "ROOT", self.root), patch.object(renderer, "render_batch", batch), \
             patch.object(renderer, "run"), patch.object(renderer.subprocess, "run"):
            renderer.render_format(self.root / "episode.json", self.episode, "16x9", 1, None, False,
                                   encoder=["-c:v", "h264_amf"])
            self.assertEqual(self.shots, ["one", "two"])

    def test_trusted_fframes_cli_and_plate_validation(self):
        import native_plate
        exe = self.root / "sample video.exe"
        exe.touch()
        exe.chmod(0o700)
        choice = "one=" + str(exe)
        with self.assertRaises(ValueError):
            native_plate.inputs(self.episode, [], [], [choice, choice])
        spec = native_plate.inputs(self.episode, [], [], [choice])
        output = self.root / "one.mp4"
        probe = b'{"streams":[{"duration":"1","nb_frames":"30"}]}'
        with patch.object(native_plate.subprocess, "check_output", return_value=probe), \
             patch.object(native_plate.subprocess, "run") as run:
            native_plate.render(spec["one"], output, 30, 30, (854, 480), self.root)
            self.assertEqual(run.call_args_list[0].args[0],
                             [str(exe.resolve()), "render", "--output", str(self.root / "one.fframes.mp4")])
            self.assertEqual(run.call_args_list[1].args[0][0], "ffmpeg")
            with self.assertRaisesRegex(ValueError, "duration"):
                native_plate.render(spec["one"], output, 30, 60, (854, 480), self.root)
