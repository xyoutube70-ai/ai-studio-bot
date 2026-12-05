import json, soundfile as sf
from kokoro_onnx import Kokoro
k=Kokoro('kokoro.onnx','voices.bin')
lines=[
 "How does a tiny lighter make fire with one flick?",
 "Let's take one apart.",
 "First, the body. A plastic tank full of liquid gas under pressure.",
 "On top sits a valve that keeps the gas locked inside.",
 "Then a spring, pushing a little flint stone up.",
 "And here's the secret: a rough steel wheel, a gas lever, and a metal guard.",
 "Roll the wheel, and it scrapes the flint. Hot sparks fly.",
 "Hold the lever, the valve opens, gas rushes out, and the sparks light it.",
 "Six small parts. One tiny flame.",
 "What should we open next? Tell me in the comments!",
]
meta=[]
for i,t in enumerate(lines):
    a,sr=k.create(t,voice='am_michael',speed=1.05,lang='en-us')
    sf.write(f'l{i}.wav',a,sr); meta.append({'text':t,'dur':len(a)/sr})
json.dump(meta,open('lines.json','w'),indent=1)
print(sum(m['dur'] for m in meta), [round(m['dur'],2) for m in meta])
