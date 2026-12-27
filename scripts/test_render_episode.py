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
