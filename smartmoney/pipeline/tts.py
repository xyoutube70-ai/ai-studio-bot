import json, soundfile as sf
from kokoro_onnx import Kokoro
k=Kokoro('kokoro.onnx','voices.bin')
# OBJECT-SPECIFIC narration (9-11 lines). Last line is always the CTA.
lines=[
 "Why pay two dollars for air? This twenty five hundred dollar machine prints money.",
 "Drop in quarters, and a three to five minute timer starts.",
 "Inside, a compressor squeezes outside air down the hose into your tire.",
 "The money: the machine runs about fifteen hundred to twenty five hundred dollars.",
 "Plus a card reader, wiring, and a new compressor someday.",
 "Each fill costs drivers a dollar fifty to two fifty.",
 "The station owner gets ten to twenty five percent, just for the spot.",
 "The operator keeps the rest. Margins up to eighty percent. The air is free.",
 "Fun fact: California stations must give free air if you buy fuel.",
 "What should we break down next? Comment below!",
]
VOICE='am_michael'
meta=[]
for i,t in enumerate(lines):
    a,sr=k.create(t,voice=VOICE,speed=1.05,lang='en-us')
    sf.write(f'l{i}.wav',a,sr); meta.append({'text':t,'dur':len(a)/sr})
json.dump(meta,open('lines.json','w'),indent=1)
print(sum(m['dur'] for m in meta), [round(m['dur'],2) for m in meta])
