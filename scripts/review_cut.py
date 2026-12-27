"""Review a local export with Claude Video's frame sampler and Earshot meters."""
import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from earshot.features import measure

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.studio-tools/claude-video/skills/watch/scripts'))
from frames import extract, get_metadata


def picture(movie, folder):
    duration = get_metadata(str(movie))['duration_seconds']
    samples = extract(str(movie), folder / 'samples', 2, resolution=512, max_frames=120)
    times, dark, still = [], [], []
    prior = None
    for frame in samples:
        with Image.open(frame['path']) as im:
            thumb = np.array(im.convert('L').resize((64, 36)), dtype=float)
        times.append(round(frame['timestamp_seconds'], 2))
        dark.append(bool(thumb.max() < 12))
        still.append(prior is not None and float(np.abs(prior-thumb).mean()) < .32)
        prior = thumb
    issues = []
    for flags, label, threshold in [(dark, 'Black picture', 1.5), (still, 'Little visible movement', 5)]:
        start = None
        for i, flag in enumerate(flags + [False]):
            if flag and start is None:
                start = i
            if not flag and start is not None:
                end = times[i] if i < len(times) else duration
                if end-times[start] >= threshold and i-start >= 2:
                    issues.append(dict(at=times[start], message=f'{label} in samples until {end:.1f}s',
                                       blocking=label == 'Black picture' or start == 1 and i == len(times)))
                start = None
    count = min(16, len(samples))
    indices = np.linspace(0, len(samples)-1, count, dtype=int)
    with Image.open(samples[0]['path']) as im:
        w, h = (352, 198) if im.width > im.height else (180, 320)
    sheet = Image.new('RGB', (4*w, math.ceil(count/4)*(h+20)), '#131517')
    draw = ImageDraw.Draw(sheet)
    for j, i in enumerate(indices):
        x, y = j%4*w, j//4*(h+20)
        with Image.open(samples[i]['path']) as im:
            im.thumbnail((w, h))
            sheet.paste(im, (x, y))
        draw.text((x+6, y+h+2), f'{times[i]:.2f}s', fill='white')
    sheet.save(folder/'sheet.jpg', quality=90)
    return dict(samples=len(times), times=[times[i] for i in indices], issues=issues)


def audio(movie):
    # Bound memory for long episodes. Report the range across windows, not a fabricated integrated LUFS.
    cmd = ['ffmpeg', '-nostdin', '-v', 'error', '-i', str(movie), '-map', '0:a:0',
           '-ac', '2', '-ar', '48000', '-f', 'f32le', '-']
    rows = []
    with subprocess.Popen(cmd, stdout=subprocess.PIPE) as proc:
        try:
            while raw := proc.stdout.read(15*48000*8):
                if len(raw) < 48000*8*.005:
                    break
                m = measure(np.frombuffer(raw, dtype='<f4').reshape(-1, 2).copy(), light=True)
                lufs = m.get('lufs')
                rows.append(dict(at=len(rows)*15, peak=m['true_peak_dbtp'], clips=m['clipped_samples'],
                                 rms=m['rms_dbfs'], lufs=lufs if lufs is not None and math.isfinite(lufs) else None))
        finally:
            proc.stdout.close()
        if proc.wait() or not rows:
            raise RuntimeError('Cannot measure audio stream')
    return rows


def run(movie, folder, has_audio, repair=False):
    result = picture(movie, folder)
    result['audio'] = []
    if has_audio:
        rows = audio(movie)
        peak = max(r['peak'] for r in rows)
        if repair and peak > -.5:
            # Leave the video bitstream unchanged. Only adopt a repair after measuring it.
            temp = movie.with_suffix('.levelled.mp4')
            gain = -1.8 - peak
            subprocess.run(['ffmpeg', '-nostdin', '-y', '-v', 'error', '-i', str(movie),
                            '-c:v', 'copy', '-af', f'volume={gain:.2f}dB', '-c:a', 'aac',
                            '-b:a', '192k', '-movflags', '+faststart', str(temp)], check=True)
            repaired = audio(temp)
            if max(r['peak'] for r in repaired) < peak:
                temp.replace(movie)
                rows = repaired
                result['repair'] = f'Lowered the master by {-gain:.1f} dB and measured it again.'
        result['audio'] = rows
        for row in rows:
            if row['peak'] >= 0 or row['clips'] > 0:
                result['issues'].append(dict(at=row['at'], message='Audio peaks too high. Lower the mix.', blocking=True))
            if row['rms'] < -65:
                result['issues'].append(dict(at=row['at'], message='Check the silent audio section.', blocking=len(rows)==1))
    (folder/'measurements.json').write_text(json.dumps(result, allow_nan=False), encoding='utf-8')


if __name__ == '__main__':
    run(Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3] == 'audio', 'repair' in sys.argv[4:])
