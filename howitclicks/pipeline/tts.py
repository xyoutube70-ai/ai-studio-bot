import json, soundfile as sf
from kokoro_onnx import Kokoro
k=Kokoro('kokoro.onnx','voices.bin')
# 8 lines, about 55-65 words in total, 11 words at most per line. See README, "Script".
lines=[
 "How does one flick make fire?",                                   # 0 hook: question, 9 words at most
 "The secret is a hidden shower of sparks.",                        # 1 tease the secret
 "A tank of liquid gas, and a tiny valve.",                         # 2 parts 1 + 2
 "A spring pushes flint against this rough wheel.",                 # 3 parts 3 + 4
 "Then a gas lever, and a metal guard.",                            # 4 parts 5 + 6
 "Roll the wheel. It scrapes the flint, and sparks fly.",           # 5 mechanism, first action
 "The lever lets gas out, and the sparks light it.",                # 6 payoff
 "Six parts, one thumb, real fire.",                                # 7 loop line: leads back into the question
]
meta=[]
for i,t in enumerate(lines):
    a,sr=k.create(t,voice='am_michael',speed=1.05,lang='en-us')
    sf.write(f'l{i}.wav',a,sr); meta.append({'text':t,'dur':len(a)/sr})
json.dump(meta,open('lines.json','w'),indent=1)
n=sum(len(x.split()) for x in lines); print(n,'words,',round(sum(m['dur'] for m in meta),1),'s of speech', [round(m['dur'],2) for m in meta])
