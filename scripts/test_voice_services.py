"""Exercise vendor request and audio contracts without contacting real services."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import urllib.request

import tts_profile as tts


class VoiceContracts(unittest.TestCase):
    def render(self, kind, data=b"raw audio", **settings):
        profile = dict(kind=kind, key="local-test", model="my-model", voice="speaker", language="en-GB")
        profile.update(settings)
        with patch.object(tts.urllib.request, 'build_opener') as opener:
            fetch = opener.return_value.open
            fetch.return_value.__enter__.return_value.read.return_value = data
            result = tts.synth(profile, 'Hello "studio"')
            req = fetch.call_args.args[0]
            self.assertNotIn(profile["key"], req.full_url)
            self.assertNotIn(profile["key"], req.data.decode())
            self.assertEqual(req.get_method(), "POST")
            return req.full_url, dict((k.lower(), v) for k, v in req.header_items()), json.loads(req.data), result

    def test_openai_and_local(self):
        for kind, url in [("openai", "https://api.openai.com/v1/audio/speech"),
                          ("compatible", "http://localhost:3456/v1/audio/speech")]:
            endpoint, headers, payload, audio = self.render(kind, url="http://localhost:3456/v1/audio/speech")
            self.assertEqual(endpoint, url)
            self.assertEqual(headers["authorization"], "Bearer local-test")
            self.assertEqual(payload, dict(input='Hello "studio"', voice='speaker', model='my-model', response_format='wav'))
            self.assertEqual(audio, b"raw audio")

    def test_elevenlabs(self):
        url, headers, payload, _ = self.render('elevenlabs', voice='v 1')
        self.assertTrue(url.endswith('/v1/text-to-speech/v%201'))
        self.assertEqual(headers['xi-api-key'], 'local-test')
        self.assertEqual(payload['model_id'], 'my-model')

    def test_google(self):
        _, headers, payload, audio = self.render('google', b'{"audioContent":"V0FW"}')
        self.assertEqual(audio, b'WAV')
        self.assertEqual(headers['x-goog-api-key'], 'local-test')
        self.assertEqual(payload['voice'], dict(languageCode='en-GB', name='speaker'))

    def test_sarvam(self):
        for name, function in [('svc-1234', 'call_saved_voice'), ('shubh', 'call_sarvam_tts')]:
            with patch.object(tts, function, return_value=b'sound') as call:
                self.assertEqual(tts.synth(dict(kind='sarvam', voice=name, language='hi-IN',
                                                key='secret', model='bulbul:v3'), 'hello'), b'sound')
                self.assertEqual(call.call_args.kwargs['text'], 'hello')

    def test_custom_raw(self):
        _, headers, payload, audio = self.render('custom', url='http://localhost:4000/speech',
            body={'commands': ['{{voice}}', '{{language}}', '{{text}}']}, header='X-Token', response='', bearer=False)
        self.assertEqual(headers['x-token'], 'local-test')
        self.assertEqual(payload, {'commands': ['speaker', 'en-GB', 'Hello "studio"']})
        self.assertEqual(audio, b'raw audio')

    def test_unexpected_data_and_redirects(self):
        self.assertIsNone(tts.NoRedirect().redirect_request(None))
        with self.assertRaisesRegex(RuntimeError, 'audio file'):
            tts.normalize(b"<html>error</html>", None, 1)
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaises(ValueError):
                tts.narrate(dict(id='../bad', scenes=[]), {}, 1, root=Path(tmp))
