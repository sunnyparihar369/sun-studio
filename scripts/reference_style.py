"""Visual-only reference measurements. No model, audio decoding, or network access."""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

try:
    import cv2
except (ImportError, OSError):
    cv2 = None


# Only self-contained video containers, never playlists, network or external tracks.
limits = ['-v', 'error', '-protocol_whitelist', 'file,pipe', '-format_whitelist',
          'mov,matroska,webm,mov,mp4,m4a,3gp,3g2,mj2,avi']


def decode(path):
    meta = json.loads(subprocess.check_output([
        'ffprobe', *limits, '-select_streams', 'V:0', '-show_entries',
        'stream=width,height,duration:stream_side_data=rotation:format=duration',
        '-of', 'json', path], timeout=15, stderr=subprocess.DEVNULL))
    track = meta['streams'][0]
    length = float(track.get('duration') or meta['format']['duration'])
    w, h = track['width'], track['height']
    if any(s.get('rotation', 0) % 180 for s in track.get('side_data_list', [])):
        w, h = h, w
    if not (1 <= length <= 600 and 0.33 < w/h < 3.1 and 0 < w*h <= 4096*2304):
        raise ValueError('Use a 1 second to 10 minute video, up to 4K, in a standard aspect ratio.')
    fps = min(15, int(2700/length))
    x, y = (160, round(160*h/w)) if w >= h else (round(160*w/h), 160)
    cmd = ['ffmpeg', '-nostdin', *limits, '-threads', '3', '-i', path, '-map', '0:V:0',
           '-an', '-sn', '-dn', '-filter_threads', '2', '-vf',
           f'fps={fps},scale={x}:{y}:flags=area', '-frames:v', str(round(length*fps)),
           '-pix_fmt', 'bgr24', '-f', 'rawvideo', 'pipe:1']
    buf = subprocess.check_output(cmd, timeout=130, stderr=subprocess.DEVNULL)
    frames = np.frombuffer(buf, dtype=np.uint8).reshape((-1, y, x, 3))
    if len(frames) < max(4, length*fps*.95):
        raise ValueError("Couldn't decode the whole clip. Try an MP4 export.")
    return frames, fps, length, '9x16' if w < h else '16x9'


def palette(pixels):
    rgb = pixels.reshape(-1, 3)[:, ::-1].astype('int32')
    bins = (rgb // 24) @ np.array([121, 11, 1])
    n = np.bincount(bins)
    means = np.stack([np.bincount(bins, weights=p) / np.maximum(1, n) for p in rgb.T], axis=1)
    colors = []
    scores = np.sqrt(n)
    for _ in range(6):
        p = means[scores.argmax()]
        if not scores.max():
            break
        colors.append('#%02x%02x%02x' % tuple(p.round().astype(int)))
        d = np.linalg.norm(means-p, axis=1)
        scores *= np.where(d < 33, 0, np.minimum(1, d/140))
    return colors


def gesture_windows(starts, ends, change, fps, cols):
    # Prefer sustained changes within a shot over a single flash or hard cut.
    rows = 12 // cols
    edges = np.linspace(0, ends[-1], rows+1, dtype=int)
    windows = []
    for first, last in zip(edges, edges[1:]):
        choices = []
        for left, right in zip(starts, ends):
            a, b = max(first, left), min(last, right)
            if b-a < cols:
                continue
            step = min(max(1, round(.23*fps)), (b-a-1)//(cols-1))
            span = step*(cols-1)
            score = np.convolve(np.minimum(.10, change[a:b-1]), np.ones(span), 'valid')
            pos = a + int(np.argmax(score)) if score.max() else (a+b-span-1)//2
            choices.append((float(score.max()), pos, step))
        if choices:
            _, pos, step = max(choices)
        else:
            # A very short shot straddles a sampling boundary. Stay within its cut.
            mid = (first+last)//2
            a, b = next((l, r) for l, r in zip(starts, ends) if l <= mid < r)
            step = min(max(1, round(.23*fps)), (b-a-1)//(cols-1))
            pos = max(a, min(mid-(cols//2)*step, b-1-(cols-1)*step))
        windows.append((int(pos), int(step)))
    return windows


def contact_sheet(path, frames, fps, cols, windows, ignore):
    # Seek to a few short intervals at higher resolution for line and pose details.
    h, w = frames.shape[1:3]
    x, y = round(w*2.4), round(h*2.4)
    rows = []
    for start, step in windows:
        if step == 0:
            return None
        cmd = ['ffmpeg', '-nostdin', *limits, '-threads', '3', '-ss', str(start/fps),
               '-i', path, '-map', '0:V:0', '-an', '-sn', '-dn', '-filter_threads', '2',
               '-vf', f'fps={fps},select=not(mod(n\\,{step})),scale={x}:{y}:flags=area',
               '-fps_mode', 'passthrough', '-frames:v', str(cols),
               '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1']
        try:
            buf = subprocess.check_output(cmd, timeout=8, stderr=subprocess.DEVNULL)
            row = np.frombuffer(buf, dtype=np.uint8).reshape((cols, y, x, 3))
        except (subprocess.SubprocessError, ValueError):
            return None
        rows.append(np.hstack(row[:, :int(y*.64)] if ignore else row))
    return np.vstack(rows)


def cover_times(views, starts, ends, fps):
    """Find distinct, legible frames away from cuts, fades and end cards."""
    indices = np.unique([a+int((b-a-1)*ratio) for a, b in zip(starts, ends)
                         for ratio in (.28, .5, .72)])
    samples = views[indices, ::3, ::3].astype('float32')
    light = samples.mean(axis=3)
    contrast = np.std(light, axis=(1, 2))
    detail = np.mean(np.minimum(48, np.abs(np.diff(light, axis=2))), axis=(1, 2))
    color = np.mean(np.ptp(samples, axis=3), axis=(1, 2))
    score = np.minimum(contrast, 44) + 2*detail + .25*np.minimum(color, 85)
    levels = light.mean(axis=(1, 2))
    score *= np.clip(1.15 - np.abs(levels-np.median(levels))/180, .65, 1)
    score[indices > .93*len(views)] *= .6
    shots = np.searchsorted(starts, indices, side='right')
    picks = []
    for _ in range(3):
        i = int(np.argmax(score))
        if picks and score[i] <= 0:
            break
        picks.append(round(float(indices[i])/fps, 4))
        # Downweight repeats of a set or pose, even across different shots.
        distance = np.mean(np.abs(samples-samples[i]), axis=(1, 2, 3))
        score *= np.clip((distance-6)/30, 0, 1)
        score *= np.clip(.22+np.abs(indices-indices[i])/len(views)*3, .22, 1)
        score[shots == shots[i]] *= .22
    return picks


def analyze(frames, fps, length, aspect, ignore, vision_path=None):
    # Crop only for measurements. Don't remove subtitles from any source.
    views = frames[:, :int(frames.shape[1]*.64)] if ignore else frames
    lum = views[:, ::2, ::2].mean(axis=3, dtype=np.float32)
    change = np.mean(np.abs(np.diff(lum, axis=0)), axis=(1, 2)) / 255
    detector = 'Frame difference'
    starts = [0]
    if cv2 is not None:
        from vendor.rea_cuts.shots import build_track, detect_shots, VideoInfo
        track = build_track(views, VideoInfo(fps, length))
        shots = detect_shots(track)
        candidates = [(s.start_frame, s.transition_in) for s in shots[1:]]
        detector = 'rea-video'
    else:
        threshold = max(.13, float(np.median(change))*4)
        candidates = [(int(i+1), 'cut') for i in np.where(change > threshold)[0]]
    transitions = {}
    transitions_at = dict(candidates)
    for frame, kind in candidates:
        if frame - starts[-1] < .42*fps or len(views)-frame < .42*fps:
            continue
        starts.append(frame)
        transitions[kind] = transitions.get(kind, 0)+1
    ends = starts[1:] + [len(views)]
    durations = [round((b-a)/fps, 2) for a, b in zip(starts, ends)]
    sample = views[np.linspace(0, len(views)-1, min(len(views), 100), dtype=int)]
    light = sample.mean(axis=3, dtype=np.float32)
    edges = np.hypot(*np.gradient(light, axis=(1, 2)))
    bright = int(np.mean(light))
    flat = int(np.mean(edges < 4)*100)
    line = int(np.mean(edges > 26)*100)
    sat = int(np.mean(np.ptp(sample, axis=3)))
    contrast = int(np.percentile(light, 94)-np.percentile(light, 6))
    motion = round(float(np.median(change))*fps, 3)
    swatches = palette(sample[:, ::2, ::2])
    if contrast < 8 and len(swatches) < 2:
        raise ValueError('Very little visible detail. Try a more varied clip.')
    drawing = ('broad flat fills, clean silhouettes and distinct outlines' if flat >= 68 and line >= 4
               else 'minimal shapes, broad negative space and restrained detail' if flat >= 70
               else 'dense contours, layered detail and broken highlights' if line >= 13
               else 'soft tonal modeling, layered shapes and gradual shading')
    lighting = ('low key with focused pools of light' if bright < 78 else
                'bright high key with soft shadows' if bright > 167 else 'balanced midtones and selective shadows')
    motion_note = ('held poses with isolated acting accents' if motion < .10 else
                   'fluid continuous movement with quick accents' if motion > .40 else 'measured movement alternating with short holds')
    light_note = lighting + (', crisp contrast' if contrast > 155 else ', compressed contrast') + (
        ', saturated colors' if sat > 72 else ', muted colors' if sat < 32 else ', selective color accents')
    # Optical flow needs spatial agreement. Ignore motion across edits and isolated actors.
    moves = []
    if cv2 is not None:
        step = max(1, fps//4)
        for i in np.linspace(0, len(lum)-step-1, min(70, len(lum)-step), dtype=int):
            if any(i < k <= i + step for k in starts):
                continue
            a, b = [v.astype('uint8') for v in (lum[i], lum[i+step])]
            points = cv2.goodFeaturesToTrack(a, 56, .035, 4)
            if points is None or len(points) < 9:
                continue
            result, ok, _ = cv2.calcOpticalFlowPyrLK(a, b, points, None, winSize=(11,11), maxLevel=2)
            offsets = (result-points).reshape(-1, 2)[ok.ravel()==1]
            if len(offsets) < 8:
                continue
            center = np.median(offsets, axis=0)
            if np.median(np.linalg.norm(offsets-center, axis=1)) > 1.5:
                continue
            moves.append('hold' if np.linalg.norm(center)<.7 else 'horizontal' if abs(center[0])>abs(center[1]) else 'vertical')
    camera = 'mixed framing' if len(moves)<4 else 'mostly steady framing'
    if moves and moves.count('hold') < len(moves)*.68:
        camera = 'lateral tracking' if moves.count('horizontal') >= moves.count('vertical') else 'vertical camera travel'
    indices = np.linspace(0, len(durations)-1, min(80,len(durations)), dtype=int)
    rhythm = [durations[i] for i in indices]
    beats = []
    for i in indices:
        a, b = starts[i], ends[i]
        mid = (a+b)//2
        level = int(np.mean(lum[a:b]))
        energy = float(np.median(change[a:b-1]))*fps if b-a>1 else 0
        beats.append(dict(light='low' if level<80 else 'high' if level>170 else 'mid',
                          action='hold' if energy<.1 else 'fast' if energy>.4 else 'steady',
                          tones=palette(views[mid:mid+1, ::2, ::2])[:3],
                          incoming=transitions_at.get(a, 'opening')))
    report = dict(detector=detector, fps=fps, duration=round(length,2), format=aspect, shots=len(starts),
                median=round(float(np.median(durations)),2), rhythm=rhythm, transitions=transitions,
                palette=swatches, drawing=drawing, lighting=light_note, motion=motion_note, camera=camera,
                measures=dict(light=bright, contrast=contrast, color=sat, flat=flat, edges=line, movement=motion),
                beats=beats, subtitleFilter=ignore)
    report['coverTimes'] = cover_times(views, starts, ends, fps)
    if vision_path:
        cols = 4 if aspect == '9x16' else 3
        windows = gesture_windows(starts, ends, change, fps, cols)
        sheet = contact_sheet(vision_path, frames, fps, cols, windows, ignore)
        if sheet is None:
            sheet = np.vstack([np.hstack(views[start+np.arange(cols)*step])
                               for start, step in windows])[:, :, ::-1]
        Path(vision_path).with_suffix('.rgb').write_bytes(sheet.tobytes())
        report['sheet'] = [*sheet.shape[:2], cols, [round(step/fps, 3) for _, step in windows]]
    return report


if __name__ == '__main__':
    try:
        frames, fps, length, aspect = decode(sys.argv[1])
        report = analyze(frames, fps, length, aspect, sys.argv[2]=='mask',
                         sys.argv[1] if sys.argv[3] == 'vision' else None)
        print(json.dumps(report, allow_nan=False))
    except (ValueError, FileNotFoundError) as exc:
        sys.exit(str(exc) if type(exc) == ValueError else 'Install FFmpeg and FFprobe to read video.')
    except Exception as exc:
        sys.exit('Cannot analyze this video (' + type(exc).__name__ + '). Try a playable MP4 or WebM.')
