"""Build the studio's local, repeatable Earshot palette. No API keys or downloaded models."""
import json
import hashlib
import re
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import soundfile as sf
from earshot.make import make

ROOT = Path(__file__).resolve().parents[1]
BANK = ROOT / 'public' / 'sfx' / 'earshot'
REQUESTS = {
    'coin': 'a coin pickup', 'pixel': '8-bit coin pickup', 'paper': 'a paper rustle',
    'steps': 'two footsteps', 'water': 'a water drop', 'glass': 'glass clink',
    'keys': 'keyboard typing', 'street': 'a street ambience', 'rain': 'rain',
    'swish': 'a soft whoosh', 'hit': 'soft impact', 'bubble': 'soft pop',
    'success': 'a soft success sound', 'click': 'a button click',
    'retro': '8-bit success', 'door': 'a door closing', 'knock': 'a knock on wood',
    'wind': 'soft wind', 'fire': 'a campfire', 'swell': 'a short riser',
}


def build():
    BANK.mkdir(parents=True, exist_ok=True)
    bank = {}
    for i, (key, request) in enumerate(REQUESTS.items()):
        bed = key in ('street', 'rain', 'wind', 'fire')
        with TemporaryDirectory(dir=BANK) as folder:
            made = make(request, out=str(Path(folder) / 'cue.wav'), n=2, seed=123 + i*97,
                        lufs=-22 if bed else -18, dur=10 if bed else None, bits=16)
            options = []
            for take in made['takes']:
                if not take['checks']['ok']:
                    continue
                wav = Path(take['file'])
                duration = sf.info(wav).duration
                name = f'{key}-{len(options)}.wav'
                wav.replace(BANK / name)
                options.append(dict(file='sfx/earshot/' + name, design=made['sound'], bed=bed,
                                    peak=take['peak_s'], duration=round(duration, 4)))
            print(key, made['sound'], len(options), flush=True)
            if options:
                bank[key] = options
    if len(bank) < 10:
        raise RuntimeError('Not enough clean takes for the sound bank')
    index = BANK / 'bank.json'
    index.with_suffix('.tmp').write_text(json.dumps(bank, indent=2), encoding='utf-8')
    index.with_suffix('.tmp').replace(index)


def custom(request):
    # Plain, short English sound descriptions only. No recipe files or shell arguments.
    if not re.fullmatch(r"[A-Za-z][A-Za-z '-]{1,78}", request):
        return None
    key = hashlib.sha256(('earshot-1:' + request.lower()).encode()).hexdigest()[:24]
    directory = BANK / 'custom'
    directory.mkdir(exist_ok=True)
    index = directory / (key + '.json')
    if index.exists():
        return json.loads(index.read_text(encoding='utf-8'))
    with TemporaryDirectory(dir=directory) as folder:
        try:
            result = make(request, out=str(Path(folder)/'sound.wav'), n=2, seed=175,
                          lufs=-18, bits=16, events=1, loop=False)
        except ValueError:
            return None
        if 'earshot makes no ' in result['summary'] or result['not_in_sound']:
            return None
        takes = []
        for m in result['takes']:
            if not m['checks']['ok']:
                continue
            source = Path(m['file'])
            name = f'{key}-{len(takes)}.wav'
            duration = sf.info(source).duration
            if duration > 12:
                continue
            source.replace(directory / name)
            takes.append(dict(file='sfx/earshot/custom/'+name, design=result['sound'],
                              peak=m['peak_s'], bed=False, duration=round(duration, 4)))
        if takes:
            tmp = Path(folder)/'index.json'
            tmp.write_text(json.dumps(takes), encoding='utf-8')
            tmp.replace(index)
        return takes or None


if __name__ == '__main__':
    if '--custom' in sys.argv:
        print(json.dumps({q: custom(q) for q in json.load(sys.stdin)}))
    else:
        build()
