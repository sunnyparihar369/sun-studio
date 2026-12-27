"""Local, repeatable export check with two original scenes and a nonmusical test signal."""
import json
import math
import subprocess
import sys
import time
import wave
import struct
from pathlib import Path
from render_episode import ROOT

episode = json.loads((ROOT / 'episodes/sample-petrol-pump.json').read_text(encoding='utf8'))
episode.update(id='sunny-export-check', fps=30, quality=480)
episode['scenes'] = episode['scenes'][:2]
folder = ROOT / 'out' / episode['id']
folder.mkdir(exist_ok=True, parents=True)
audio = ROOT / 'public/audio/sunny-export-check'
audio.mkdir(exist_ok=True, parents=True)
clip = 'audio/sunny-export-check/fixture.wav'
with wave.open(str(ROOT / 'public' / clip), 'wb') as f:
    f.setparams((1, 2, 24000, 0, 'NONE', ''))
    f.writeframes(b''.join(struct.pack('<h', round(1200*math.sin(i*.051))) for i in range(9000)))
for s in episode['scenes']:
    s.update(durationSec=.6)
    for key in ['audioFile', 'sfx', 'captions']:
        s.pop(key, None)
episode.pop('bgmFile', None)
episode['scenes'][0].update(audioFile=clip, voiceOffset=.033)
episode['scenes'][1].update(sfx=[dict(file=clip, atSec=.1, effect=True, volume=.33)])
props = folder / 'example.json'
results = []
for name, misses in [('cold', 2), ('warm', 0), ('mix', 0), ('one-shot', 1)]:
    if name == 'mix':
        episode.update(bgmFile=clip, bgmVolume=.08)
    if name == 'one-shot':
        episode['scenes'][0]['data']['headline'] = 'New opening ' + str(time.monotonic_ns())[-6:]
    props.write_text(json.dumps(episode), encoding='utf8')
    start = time.monotonic()
    cmd = [sys.executable, '-u', 'scripts/render_episode.py', str(props), '--concurrency', '1']
    if name == 'cold':
        cmd.append('--force')
    result = subprocess.run(cmd, cwd=ROOT, capture_output=True, encoding='utf8', errors='replace')
    if result.returncode:
        print(result.stdout[-1200:], result.stderr[-2200:])
        sys.exit(result.returncode)
    count = result.stdout.count('[render] 16x9 |')
    row = {'case': name, 'visualRenders': count, 'seconds': round(time.monotonic()-start, 2)}
    print(row, flush=True)
    assert count == misses, result.stdout[-1500:]
    movie = ROOT / 'out/sunny-export-check-16x9.mp4'
    streams = json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(movie)]))['streams']
    assert {s['codec_type'] for s in streams} == {'audio','video'}
    assert all(abs(float(s['duration'])-1.2)<.045 for s in streams)
    results.append(row)
(folder / 'results.json').write_text(json.dumps(results, indent=2), encoding='utf8')
