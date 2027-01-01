"""Sun Studio adapter. Samples are already decoded at a fixed frame rate."""
from dataclasses import dataclass


@dataclass
class VideoInfo:
    fps: float
    duration: float


def iter_frames(frames, info, width):
    import cv2
    for frame in frames:
        yield cv2.resize(frame, (width, round(width * frame.shape[0] / frame.shape[1])),
                         interpolation=cv2.INTER_AREA)


def frame_timing(path, n, fps):
    return None, n / fps
