import json, soundfile as sf
from kokoro_onnx import Kokoro
k=Kokoro('kokoro.onnx','voices.bin')
# OBJECT-SPECIFIC narration (9-11 lines). Last line is always the CTA.
lines=[
 "Why do pawn shops own a sixteen thousand dollar gold tester?",
 "Drop your old ring inside, and an X-ray beam hits the metal.",
 "In fifteen seconds it reads the purity. Fourteen karat is just fifty eight percent gold.",
 "Say your ring holds a thousand dollars of gold.",
 "Pawn shops often offer forty to fifty percent.",
 "Then a refiner melts it and pays the shop up to ninety eight percent.",
 "You walk out with about half.",
 "The gap pays rent, staff, and that tester.",
 "Surprise: offers swing from twenty five to eighty percent for the same gold.",
 "What should we break down next? Comment below!",
]
VOICE='am_michael'
meta=[]
for i,t in enumerate(lines):
    a,sr=k.create(t,voice=VOICE,speed=1.05,lang='en-us')
    sf.write(f'l{i}.wav',a,sr); meta.append({'text':t,'dur':len(a)/sr})
json.dump(meta,open('lines.json','w'),indent=1)
print(sum(m['dur'] for m in meta), [round(m['dur'],2) for m in meta])
