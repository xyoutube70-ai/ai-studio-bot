# FAST FORMAT (since 2026-12-26): 8 short lines, 20-26 s in total, no dead air, loops into its own first frame.
# Why: on the old 38-45 s format a third of the viewers left at 5-8 s ("Let's take one apart", "First, the base...") and half were gone by 13 s.
# Lines: 0 hook question | 1 the secret (tease) | 2,3,4 the six parts, two per line | 5 mechanism, first action | 6 payoff | 7 loop line that leads back into line 0
import json,os,sys
EPISODE=os.environ.get('EPISODE','EP.01 · THE CLICK PEN')
m=json.load(open('lines.json'))
if len(m)!=8: sys.exit(f'timeline.py needs exactly 8 lines, got {len(m)} (see README, "Script")')
GAP=[0.12,0.06,0.08,0.08,0.16,0.12,0.14,0]      # silence after each line
t=0.08; L=[]
for x,gp in zip(m,GAP):
    L.append({'s':round(t,3),'e':round(t+x['dur'],3),'text':x['text']}); t+=x['dur']+gp
T=round(L[-1]['e']+0.3,3)
s=[l['s'] for l in L]; e=[l['e'] for l in L]
two=lambda i:[round(s[i]+0.32*(e[i]-s[i]),3),round(s[i]+0.86*(e[i]-s[i]),3)]   # two parts land inside one line
tl={'T':T,'lines':L,
 'hook':[0,round(e[0]+0.1,3)],                     # full question on screen from frame 0
 'act':[5,6],                                      # line numbers of the two mechanism lines: use TL.lines[TL.act[0]], TL.lines[TL.act[1]]
 'explode':[s[1]+0.05,s[1]+0.75],
 'snaps':two(2)+two(3)+two(4),
 'clicks':[0.25,round(max(1.3,e[0]-0.75),3),round(s[5]+0.6,3),round(s[6]+0.6,3)],   # the mechanism already fires at 0.25 s
 'cutaway':[round(s[5]-0.15,3),round(e[6]+0.1,3)],
 'endcard':s[7],'episode':EPISODE}
json.dump(tl,open('timeline.json','w'),indent=1); print('total',T,'s')
if T>27: print('TOO LONG: cut words until the total is 26 s or less')
