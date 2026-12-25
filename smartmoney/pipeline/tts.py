import json, soundfile as sf
from kokoro_onnx import Kokoro
k=Kokoro('kokoro.onnx','voices.bin')
# OBJECT-SPECIFIC narration: 8 lines, about 60-68 words in total, 11 words at most per line. See README, "Script".
lines=[
 "Why buy a sixteen thousand dollar box to test gold?",       # 0 hook: question + price
 "An X-ray hits your ring and reads its real purity.",        # 1 mechanism (cutaway)
 "Say it holds a thousand dollars of gold.",                  # 2 costs A
 "The shop offers about half, then sells to a refiner.",      # 3 costs B
 "You leave with roughly five hundred.",                      # 4 price per use / sale
 "The gap pays rent, staff, and that box.",                   # 5 who earns what
 "But offers swing from twenty five to eighty percent.",      # 6 surprising fact
 "Same gold, very different money.",                          # 7 loop line: leads back into the question
]
VOICE='am_michael'
meta=[]
for i,t in enumerate(lines):
    a,sr=k.create(t,voice=VOICE,speed=1.05,lang='en-us')
    sf.write(f'l{i}.wav',a,sr); meta.append({'text':t,'dur':len(a)/sr})
json.dump(meta,open('lines.json','w'),indent=1)
n=sum(len(x.split()) for x in lines); print(n,'words,',round(sum(m['dur'] for m in meta),1),'s of speech', [round(m['dur'],2) for m in meta])
