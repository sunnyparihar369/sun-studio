import base64
import json
import unittest
from unittest.mock import patch

from speech_timing import boundaries, display_words
from tts_profile import synth


class SpeechTimingTests(unittest.TestCase):
    alignment = dict(characters=list("Hi  A"),
                     character_start_times_seconds=[0, .1, .2, .3, .4],
                     character_end_times_seconds=[.1, .2, .3, .4, .6])

    def test_character_alignment_preserves_script_and_scales_for_speed(self):
        times = boundaries(dict(alignment=self.alignment))
        self.assertEqual(times, [(0, .2), (.4, .6)])
        self.assertEqual(display_words("Hello A!", times, .28, 2), [
            dict(word="Hello", start=0, end=.1), dict(word="A!", start=.2, end=.28)])
        self.assertEqual(display_words("Hi!", times, .6), [])
        self.assertEqual(display_words("Hi A", times, .3), [])

    def test_custom_json_and_malformed_cues(self):
        cue = dict(start=.4, end=.6)
        self.assertEqual(boundaries(dict(words=[cue])), [(.4, .6)])
        for entry in [None, dict(start=.7, end=.6), dict(start=-1, end=.2),
                      dict(start=.2, end="nan"), dict(start=0, end=.2)]:
            self.assertEqual(boundaries(dict(words=[cue, entry])), [])
        for entry in [None, {}, dict(self.alignment, characters=list("Hi"))]:
            self.assertEqual(boundaries(dict(alignment=entry)), [])

    @patch("tts_profile.urllib.request.build_opener")
    def test_timed_and_raw_speech_responses(self, opener):
        profile = dict(kind="elevenlabs", key="test", voice="unit", model="model")
        response = opener.return_value.open.return_value.__enter__.return_value
        audio = b"mock audio"
        encoded = base64.b64encode(audio).decode()
        response.read.return_value = json.dumps(dict(audio_base64=encoded, alignment=self.alignment)).encode()
        times = []
        self.assertEqual(synth(profile, "Hi A", times), audio)
        self.assertEqual(times, [(0, .2), (.4, .6)])
        self.assertTrue(opener.return_value.open.call_args.args[0].full_url.endswith("/unit/with-timestamps"))
        response.read.return_value = audio
        self.assertEqual(synth(profile, "Hi A"), audio)
        self.assertTrue(opener.return_value.open.call_args.args[0].full_url.endswith("/unit"))
        profile.update(kind="custom", url="https://example.invalid/voice", response="clip.audio",
                       header="Authorization", bearer=True, body={}, language="en-US")
        response.read.return_value = json.dumps(dict(clip=dict(audio=encoded), words=[dict(start=.1, end=.3)])).encode()
        times = []
        self.assertEqual(synth(profile, "Hi", times), audio)
        self.assertEqual(times, [(.1, .3)])
