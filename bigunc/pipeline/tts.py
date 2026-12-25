"""Usage: python3 tts.py eps/<ep>  -> writes <ep>/vo/NN.wav and <ep>/timeline.json"""
import json, os, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

ep = sys.argv[1]
spec = json.load(open(os.path.join(ep, "lines.json")))
os.makedirs(os.path.join(ep, "vo"), exist_ok=True)
k = Kokoro("kokoro-v1.0.onnx", "voices-v1.0.bin")
t = 0.1   # fast format since 2026-12-26: the first line starts at once
lines = []
for i, ln in enumerate(spec["lines"]):
    samples, sr = k.create(ln["text"], voice="am_santa", speed=1.0, lang="en-us")
    samples = np.asarray(samples, dtype=np.float32)
    # trim silence
    nz = np.where(np.abs(samples) > 0.01)[0]
    if len(nz):
        samples = samples[max(0, nz[0] - 600): nz[-1] + 1800]
    path = os.path.join(ep, "vo", f"{i:02d}.wav")
    sf.write(path, samples, sr)
    d = len(samples) / sr
    lines.append({"s": round(t, 3), "e": round(t + d, 3), "text": ln["text"], "key": ln.get("key", ""), "wav": path})
    t += d + ln.get("pause", 0.15)
total = t + 0.9
if total > 29: print('TOO LONG: cut words or pauses until the total is 28 s or less')
json.dump({"lines": lines, "total": round(total, 3), "sr": sr, "title": spec["card"]}, open(os.path.join(ep, "timeline.json"), "w"), indent=1)
print(ep, "total", round(total, 2))
