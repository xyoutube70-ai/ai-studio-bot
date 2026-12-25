# FAST FORMAT (since 2026-12-26): 8 short lines, 20-26 s in total, no dead air, loops into its own first frame.
# Why: on the old 38-45 s format most viewers swiped in the first seconds and more than half of the rest were gone by 9 s (the object stood still for 8 s).
# Lines: 0 hook question with the price | 1 mechanism in the cutaway, at once | 2 costs A | 3 costs B | 4 price per use | 5 who earns what | 6 surprising fact | 7 loop line back into line 0
import json,os,sys
TOPIC=os.environ.get('TOPIC','THE GAS STATION AIR MACHINE')
m=json.load(open('lines.json'))
if len(m)!=8: sys.exit(f'timeline.py needs exactly 8 lines, got {len(m)} (see README, "Script")')
GAP=[0.12,0.12,0.08,0.10,0.10,0.12,0.12,0]      # silence after each line
t=0.08; L=[]
for x,gp in zip(m,GAP):
    L.append({'s':round(t,3),'e':round(t+x['dur'],3),'text':x['text']}); t+=x['dur']+gp
T=round(L[-1]['e']+0.3,3)
s=[l['s'] for l in L]; e=[l['e'] for l in L]
# ===== OBJECT-SPECIFIC beats (seconds). Keep the keys; change which line each beat hangs on only if the script needs it. =====
B={
 'price':0.1,                          # the price tag is already counting on frame 0
 'coin':s[1]-0.1,                      # mechanism trigger (coin drop / button)
 'cutaway':[s[1]-0.1,e[1]+0.25],       # shell goes transparent, mechanism works
 'money':s[2],                         # object shrinks up, money panels begin
 'bars':[s[2]+0.25,s[2]+0.25+0.5*(e[2]-s[2]),s[3]+0.2,s[3]+0.2+0.5*(e[3]-s[3])],
 'chip':s[4],                          # price-per-use chip
 'flow':[s[5]-0.9,e[5]+0.2],           # money-flow diagram
 'split':[s[5]+0.25,s[5]+0.25+0.45*(e[5]-s[5])],
 'fact':[s[6],e[6]+0.12],              # surprising-fact card
}
sfx=[['cash',0.75],['coin',B['coin']+0.45],['hum',B['cutaway'][0]+0.3,B['cutaway'][1]-0.3],['whoosh',B['money']]]
sfx+=[['click',b] for b in B['bars']]+[['cash',B['chip']+0.15]]+[['coin',B['split'][0]+0.5],['coin',B['split'][1]+0.5],['pop',B['fact'][0]+0.1]]
tl={'T':T,'lines':L,'hook':[0,round(e[0]+0.1,3)],'beats':B,'sfx':sfx,'endcard':s[-1],'topic':TOPIC}
json.dump(tl,open('timeline.json','w'),indent=1); print('total',T,'s')
if T>27: print('TOO LONG: cut words until the total is 26 s or less')
