import json, soundfile as sf
from kokoro_onnx import Kokoro
k=Kokoro('kokoro.onnx','voices.bin')
lines=[
 "Ever wonder what really happens when you click a pen?",
 "Let's take one apart.",
 "First, the barrel. Just a plastic tube with a hole at the tip.",
 "Inside goes the ink refill, with a tiny steel ball that rolls ink onto the paper.",
 "Then a spring, always pushing the refill back up.",
 "And here's the secret: a little rotating cam.",
 "Press the button, and the cam turns and locks on a notch. Tip out.",
 "Press again, it turns into a deeper slot, and the spring pulls the tip back in.",
 "Six cheap parts. One perfect click.",
 "What should we open next? Tell me in the comments!",
]
meta=[]
for i,t in enumerate(lines):
    a,sr=k.create(t,voice='am_michael',speed=1.05,lang='en-us')
    sf.write(f'l{i}.wav',a,sr); meta.append({'text':t,'dur':len(a)/sr})
json.dump(meta,open('lines.json','w'),indent=1)
print(sum(m['dur'] for m in meta), [round(m['dur'],2) for m in meta])
