import json,os
EPISODE=os.environ.get('EPISODE','EP.01 · THE CLICK PEN')
m=json.load(open('lines.json'))
t=0.5; L=[]
for x in m:
    L.append({'s':round(t,3),'e':round(t+x['dur'],3),'text':x['text']}); t+=x['dur']+0.35
T=round(L[-1]['e']+1.6,3)
s=[l['s'] for l in L]
tl={'T':T,'lines':L,
 'explode':[s[1],s[1]+1.1],
 'snaps':[s[2]+0.9,s[3]+1.0,s[4]+0.8,s[5]+0.6,s[5]+1.5,s[5]+2.4],
 'clicks':[s[0]+1.3,s[0]+2.3,s[6]+1.0,s[7]+0.9],
 'cutaway':[s[6]-0.2,s[8]+0.2],
 'endcard':s[9],'episode':EPISODE}
json.dump(tl,open('timeline.json','w'),indent=1); print(T)
