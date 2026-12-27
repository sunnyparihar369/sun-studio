"""Map provider-reported cues to display words without replacing the user's script."""
import math
import re


def boundaries(response):
    """Support ElevenLabs character alignment or a custom words array, in seconds."""
    result = []
    try:
        if "alignment" in response:
            a = response["alignment"]
            chars = a["characters"]
            start, end = a["character_start_times_seconds"], a["character_end_times_seconds"]
            if not (len(chars) == len(start) == len(end)) or not all(len(c) == 1 for c in chars):
                return []
            times = [(start[m.start()], end[m.end()-1]) for m in re.finditer(r"\S+", "".join(chars))]
        else:
            times = [(row["start"], row["end"]) for row in response.get("words", [])]
        for start, end in times:
            a, b = float(start), float(end)
            if not (math.isfinite(a) and math.isfinite(b) and 0 <= a < b <= 600):
                return []
            if result and a < result[-1][0]:
                return []
            result.append((a, b))
    except (ValueError, TypeError, KeyError, IndexError, OverflowError):
        return []
    return result


def display_words(text, times, duration, speed=1):
    words = text.split()
    if len(words) != len(times):
        return []
    result = []
    for word, (a, b) in zip(words, times):
        start = round(a / speed, 5)
        end = round(min(b / speed, duration), 5)
        if start >= end:
            return []
        result.append(dict(word=word, start=start, end=end))
    return result
