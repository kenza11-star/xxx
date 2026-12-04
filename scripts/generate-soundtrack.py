"""Render the original Little Units V4 soundtrack to two mono Vorbis loops."""
import array
import math
import subprocess
from pathlib import Path

RATE = 22050
ROOT = Path(__file__).resolve().parents[1] / "public" / "audio"
SONGS = {
    "workshop": ([45, 48, 52, 50], [69, 72, 76, 79, 74, 76, 72, 69]),
    "lamplight": ([45, 41, 48, 43], [76, 74, 72, 69, 72, 76, 79, 76]),
}


def frequency(note):
    return 440 * (2 ** ((note - 69) / 12))


def render(bass, melody):
    samples = array.array("h")
    for i in range(RATE * 24):
        t = i / RATE
        chord, bar = divmod(t, 6)
        beat, progress = divmod(t, 1.5)
        low = frequency(bass[int(chord)])
        high = frequency(melody[int(beat) % len(melody)])
        swell = math.sin(math.pi * bar / 6) ** 2
        pluck = (1 - math.exp(-24 * progress)) * math.exp(-2.5 * progress)
        pad = sum(math.sin(math.tau * low * ratio * t) for ratio in (1, 1.5, 2))
        lead = math.sin(math.tau * high * progress) + .24 * math.sin(math.tau * high * 2 * progress)
        edge = min(t, 24 - t, .4) / .4
        samples.append(int(32767 * edge * (.035 * swell * pad + .12 * pluck * lead)))
    return samples


if __name__ == "__main__":
    ROOT.mkdir(exist_ok=True)
    for name, (bass, melody) in SONGS.items():
        subprocess.run(
            ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1",
             "-i", "pipe:0", "-c:a", "libvorbis", "-q:a", "2", str(ROOT / f"{name}.ogg")],
            input=render(bass, melody).tobytes(), check=True,
        )
