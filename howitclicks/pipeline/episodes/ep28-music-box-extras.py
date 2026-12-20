# ep28 music box extras: song pins, note schedule, winding ratchet, sfx overrides (run after timeline.py)
import json
tl=json.load(open('timeline.json')); s=[l['s'] for l in tl['lines']]
mel={0:7,1:7,2:11,3:11,4:12,5:12,6:11,8:10,9:10,10:9,11:9,12:8,13:8,14:7}   # twinkle twinkle (traditional), upper octave
acc={0:0,2:2,4:3,6:2,7:4,8:3,10:0,12:4,14:0}                              # simple low accompaniment
song=[[b,l] for b,l in mel.items()]+[[b,l] for b,l in acc.items()]
A0=0.35; bA=min(0.34,(s[1]+0.1-A0)/8)
cut1=tl['cutaway'][1]; B0=s[7]+0.35; bB=min(0.42,(cut1-0.3-B0)/16)
W=[s[6]+0.9, min(s[6]+3.3, s[7]-0.2)]
notes=[]
for k in range(8): notes+=[[round(A0+(k+0.5)*bA,3),l] for b,l in song if b==k]
for k in range(8,24): notes+=[[round(B0+(k-7.5)*bB,3),l] for b,l in song if b==k%16]
scale=[0,2,4,5,7,9,11]; f=lambda l: 523.25*2**((12*(l//7)+scale[l%7])/12)
tl.update(song=song,playA=[A0,bA],playB=[B0,bB],wind=W,notes=notes,
  plinks=[[t,round(f(l),2)] for t,l in notes],
  ratchet=[round(W[0]+i*0.16,3) for i in range(int((W[1]-W[0])/0.16))],
  click_sfx=[tl['clicks'][2],B0-0.05],
  bed_mute=[[A0-0.1,A0+8*bA+0.6],[B0-0.2,B0+16*bB+0.8]])
json.dump(tl,open('timeline.json','w'),indent=1); print(A0,bA,B0,bB,W,len(notes))
