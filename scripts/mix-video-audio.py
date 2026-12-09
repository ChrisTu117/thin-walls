"""Rebuild the gameplay video's soundtrack from the game's own audio files.

python3 scripts/mix-video-audio.py <outdir>
Reads <outdir>/audio-log.json written by capture-video.cjs and writes <outdir>/audio.wav.
Follows src/audio.js: playMix loops each sound from offset (i*0.37) % duration, gain 0.8 when several,
stereo spread -0.5..0.5, fade in 0.25 s / out 0.6 s, muffled = 0.75 gain through a 1100 Hz lowpass.
Music and voicemail are plain <audio> elements: play from 0, volume changes, pause, loop.
"""
import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np

SR = 48000
ROOT = Path(__file__).resolve().parent.parent
out = Path(sys.argv[1])
log = json.loads((out / "audio-log.json").read_text())
total = log["frames"] / log["fps"]
N = int(total * SR) + SR
mix = np.zeros((N, 2), dtype=np.float64)
cache = {}


def load(rel):
    if rel not in cache:
        raw = subprocess.run(
            ["ffmpeg", "-v", "error", "-i", str(ROOT / "public" / rel), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
            check=True, capture_output=True).stdout
        cache[rel] = np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).astype(np.float64)
    return cache[rel]


def lowpass(x, fc=1100.0, q=math.sqrt(0.5)):
    # RBJ biquad lowpass, same shape as the Web Audio BiquadFilter default Q
    w = 2 * math.pi * fc / SR
    alpha = math.sin(w) / (2 * q)
    b0 = (1 - math.cos(w)) / 2
    b1 = 1 - math.cos(w)
    b2 = b0
    a0 = 1 + alpha
    a1 = -2 * math.cos(w)
    a2 = 1 - alpha
    b = np.array([b0, b1, b2]) / a0
    a = np.array([1, a1 / a0, a2 / a0])
    try:
        from scipy.signal import lfilter
        return lfilter(b, a, x, axis=0)
    except ImportError:
        y = np.zeros_like(x)
        x1 = x2 = y1 = y2 = np.zeros(x.shape[1])
        for n in range(len(x)):
            y[n] = b[0] * x[n] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2
            x2, x1, y2, y1 = x1, x[n], y1, y[n]
        return y


events = log["events"]
# --- sound mixes (listening) ---
stops = [e["t"] for e in events if e["kind"] == "stop"]
for e in [e for e in events if e["kind"] == "mix"]:
    start = e["t"]
    secs = e["seconds"]
    later = [s for s in stops if s > start + 1e-6]
    end = min(start + secs, later[0]) if later else start + secs
    n = int((end - start) * SR)
    if n <= 0:
        continue
    ids = e["ids"]
    seg = np.zeros((n, 2))
    for i, sid in enumerate(ids):
        buf = load(f"sfx/{sid}.mp3")
        dur = len(buf)
        off = int(((i * 0.37) % max(0.01, dur / SR)) * SR)
        idx = (off + np.arange(n)) % dur
        mono = buf[idx].mean(axis=1)
        g = 0.8 if len(ids) > 1 else 1.0
        pan = -0.5 + i / (len(ids) - 1) if len(ids) > 1 else 0.0
        # Web Audio StereoPanner on a mono-mixed source: equal-power
        x = (pan + 1) / 2
        seg[:, 0] += mono * g * math.cos(x * math.pi / 2)
        seg[:, 1] += mono * g * math.sin(x * math.pi / 2)
    peak = 0.75 if e["muffled"] else 1.0
    t = np.arange(n) / SR
    env = np.where(t < 0.25, t / 0.25 * peak, peak)
    env = np.where(t > secs - 0.6, np.clip((secs - t) / 0.6, 0, 1) * peak, env)
    seg *= env[:, None]
    if e["muffled"]:
        seg = lowpass(seg)
    a = int(start * SR)
    mix[a:a + n] += seg[: max(0, N - a)]

# --- <audio> elements (music, voicemail) ---
media = {}
for e in events:
    if e["kind"] == "play":
        media[e["id"]] = {"src": e["src"], "loop": e["loop"], "start": e["t"], "vols": [(e["t"], e["vol"])], "end": total}
    elif e["kind"] == "vol" and e["id"] in media:
        media[e["id"]]["vols"].append((e["t"], e["vol"]))
    elif e["kind"] == "pause" and e["id"] in media:
        media[e["id"]]["end"] = min(media[e["id"]]["end"], e["t"])
for m in media.values():
    rel = m["src"]
    # src pathname is like /music/night.mp3 (or /<base>/music/night.mp3)
    for root in ("music/", "vo/"):
        if root in rel:
            rel = rel[rel.index(root):]
    buf = load(rel)
    n = int((m["end"] - m["start"]) * SR)
    if n <= 0:
        continue
    idx = np.arange(n)
    if m["loop"]:
        idx = idx % len(buf)
    else:
        n = min(n, len(buf))
        idx = idx[:n]
    seg = buf[idx].copy()
    vol = np.empty(n)
    for k, (tv, v) in enumerate(m["vols"]):
        a = max(0, int((tv - m["start"]) * SR))
        vol[a:] = v
    seg *= vol[:, None]
    a = int(m["start"] * SR)
    mix[a:a + n] += seg[: max(0, N - a)]

mix = mix[: int(total * SR)]
peak = np.abs(mix).max()
print(f"duration {total:.1f}s, peak {peak:.2f}, media {len(media)}, mixes {sum(e['kind']=='mix' for e in events)}")
if peak > 0.98:
    mix *= 0.98 / peak
pcm = (mix * 32767).astype(np.int16)
import wave
with wave.open(str(out / "audio.wav"), "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
