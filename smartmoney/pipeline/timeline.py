# Builds timeline.json from lines.json. Picture events are tied to narration line starts so sound and picture stay in sync.
import json,os
TOPIC=os.environ.get('TOPIC','THE GAS STATION AIR MACHINE')
m=json.load(open('lines.json'))
t=0.5; L=[]
for x in m:
    L.append({'s':round(t,3),'e':round(t+x['dur'],3),'text':x['text']}); t+=x['dur']+0.25
T=round(L[-1]['e']+1.5,3)
s=[l['s'] for l in L]; e=[l['e'] for l in L]
# ===== OBJECT-SPECIFIC beats (seconds). Keep the keys; change which line each beat hangs on. =====
B={
 'price':s[0]+1.3,            # big price tag counts up to PRICE
 'coin':s[1]+0.4,             # mechanism trigger (coin drop / button)
 'cutaway':[s[2]-0.1,e[2]+0.3],# shell goes transparent, mechanism works
 'money':s[3],                # object shrinks up, money panels begin
 'bars':[s[3]+1.6,s[4]+0.2,s[4]+1.0,s[4]+1.8], # cost bars grow in
 'chip':s[5]+0.2,             # price-per-use chip
 'flow':[s[6],e[7]+0.2],      # money-flow diagram
 'split':[s[6]+0.6,s[7]+0.3], # coins to party 1, party 2
 'fact':[s[8],e[8]+0.2],      # surprising-fact card
}
sfx=[['cash',B['price']+0.9],['coin',B['coin']+0.45],['hum',B['cutaway'][0]+0.3,B['cutaway'][1]-0.3],['whoosh',B['money']]]
sfx+=[['click',b] for b in B['bars']]+[['cash',B['chip']+0.2]]+[['coin',B['split'][0]+0.5],['coin',B['split'][1]+0.5],['pop',B['fact'][0]+0.1]]
tl={'T':T,'lines':L,'beats':B,'sfx':sfx,'endcard':s[-1],'topic':TOPIC}
json.dump(tl,open('timeline.json','w'),indent=1); print(T)
