"""python3 audio.py eps/<ep> -> <ep>/mix.wav  (voice + ocean + original ukulele loop + synth SFX)"""
import json, os, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, lfilter

ep = sys.argv[1]
TL = json.load(open(os.path.join(ep, "timeline.json")))
SFX = json.load(open(os.path.join(ep, "sfx.json")))
SR = 48000
N = int(TL["total"] * SR)
rng = np.random.default_rng(7)
tt = np.arange(N) / SR

def lp(x, f): b, a = butter(2, f / (SR / 2)); return lfilter(b, a, x)
def bp(x, lo, hi): b, a = butter(2, [lo / (SR / 2), hi / (SR / 2)], "band"); return lfilter(b, a, x)
def resample(x, sr):
    n = int(len(x) * SR / sr); return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x)

# voice
voice = np.zeros(N); vmask = np.zeros(N)
for ln in TL["lines"]:
    x, sr = sf.read(ln["wav"]); x = resample(x, sr)
    i = int(ln["s"] * SR); j = min(N, i + len(x)); voice[i:j] += x[: j - i]; vmask[i:j] = 1
duck = lp(np.convolve(vmask, np.ones(4800) / 4800, "same"), 5)
duck = 1 - 0.65 * np.clip(duck, 0, 1)

# ocean
noise = rng.standard_normal(N)
ocean = lp(noise, 500) * (0.5 + 0.5 * np.sin(2 * np.pi * tt / 6.5) ** 2) * 0.10 + lp(noise, 2500) * 0.012

# ukulele loop (Karplus-Strong), C G Am F, original progression
def pluck(freq, dur=0.9):
    n = int(SR * dur); p = int(SR / freq); buf = rng.uniform(-1, 1, p); out = np.zeros(n)
    for k in range(n):
        out[k] = buf[k % p]; buf[k % p] = 0.5 * (buf[k % p] + buf[(k + 1) % p]) * 0.996
    return out * np.exp(-np.arange(n) / (SR * 0.45))
notes = {"C": [261.6, 329.6, 392.0, 523.3], "G": [196.0, 246.9, 293.7, 392.0], "Am": [220.0, 261.6, 329.6, 440.0], "F": [174.6, 220.0, 261.6, 349.2]}
cache = {}
uke = np.zeros(N); beat = 60 / 104 / 2
pattern = [0, 2, 1, 3, 2, 1, 3, 2]
k = 0; t0 = 0.0
while t0 < TL["total"]:
    ch = ["C", "G", "Am", "F"][(k // 8) % 4]; f = notes[ch][pattern[k % 8]]
    if f not in cache: cache[f] = pluck(f)
    i = int(t0 * SR); x = cache[f]; j = min(N, i + len(x)); uke[i:j] += x[: j - i] * (0.9 if k % 2 == 0 else 0.6)
    k += 1; t0 += beat
uke = lp(uke, 3000) * 0.11

# sfx
def env(n, a=0.003, d=0.2): e = np.exp(-np.arange(n) / (SR * d)); e[: int(a * SR)] *= np.linspace(0, 1, int(a * SR)); return e
def sweep(f0, f1, dur): n = int(SR * dur); f = np.linspace(f0, f1, n); return np.sin(2 * np.pi * np.cumsum(f) / SR)
def make(name):
    if name == "whoosh":
        n = int(SR * .6); x = rng.standard_normal(n); out = np.zeros(n)
        for s in range(0, n, 2400): out[s:s+2400] = bp(x[s:s+2400], 300 + 2500 * s / n, 900 + 3500 * s / n)
        return out * np.sin(np.linspace(0, np.pi, n)) * .5
    if name == "bonk": return sweep(320, 90, .35) * env(int(SR * .35), d=.12) * .8 + rng.standard_normal(int(SR * .35)) * env(int(SR * .35), d=.008) * .4
    if name == "tok": return sweep(900, 700, .08) * env(int(SR * .08), d=.02) * .6
    if name == "crack": return lp(rng.standard_normal(int(SR * .4)), 4000) * env(int(SR * .4), d=.06) * .7
    if name == "crash":
        n = int(SR * .9); return (lp(rng.standard_normal(n), 2500) * env(n, d=.25) + sweep(160, 50, .9) * env(n, d=.2)) * .6
    if name == "splash": n = int(SR * .7); return bp(rng.standard_normal(n), 400, 5000) * env(n, a=.01, d=.18) * .6
    if name == "gulp": return np.concatenate([sweep(180, 420, .09) * env(int(SR * .09), d=.05) for _ in range(3)]) * .5
    if name == "pop": return sweep(500, 1200, .07) * env(int(SR * .07), d=.03) * .6
    if name == "step": return lp(rng.standard_normal(int(SR * .06)), 900) * env(int(SR * .06), d=.015) * .4
    if name == "squawk":
        n = int(SR * .45); f = 700 + 250 * np.sin(2 * np.pi * 9 * np.arange(n) / SR); x = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR))
        return bp(x, 600, 3500) * np.sin(np.linspace(0, np.pi, n)) * .3
    if name == "ding": return (np.sin(2 * np.pi * 1320 * np.arange(int(SR * .8)) / SR) + .5 * np.sin(2 * np.pi * 1980 * np.arange(int(SR * .8)) / SR)) * env(int(SR * .8), d=.25) * .3
    if name == "rain": n = int(SR * 3); x = rng.standard_normal(n) * (rng.random(n) > .985); return lp(x, 6000) * .5 * np.minimum(1, np.arange(n) / (SR * .5))
    if name == "wind": n = int(SR * 2.5); return bp(rng.standard_normal(n), 200, 900) * (0.5 + 0.5 * np.sin(np.linspace(0, 3 * np.pi, n))) * np.sin(np.linspace(0, np.pi, n)) * .6
    if name == "pinch": return (sweep(1500, 2500, .1) * env(int(SR * .1), d=.04)) * .5
    if name == "tada": return sum(np.sin(2 * np.pi * f * np.arange(int(SR * .7)) / SR) for f in (523.3, 659.3, 784.0)) * env(int(SR * .7), d=.3) * .2
    return np.zeros(10)
fx = np.zeros(N)
for e in SFX:
    x = make(e["n"]); i = int(e["t"] * SR); j = min(N, i + len(x))
    if i < N: fx[i:j] += x[: j - i]

mix = voice * 1.0 + (ocean + uke) * duck + fx * 0.8
mix = mix / max(1e-6, np.max(np.abs(mix))) * 0.9
sf.write(os.path.join(ep, "mix.wav"), mix.astype(np.float32), SR)
print("mix ok", ep)
