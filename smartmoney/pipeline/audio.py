# Mix: voice (loudest) + soft original synth bed (ducked) + small cash/coin/click SFX from timeline.json 'sfx'.
import json,numpy as np,soundfile as sf
tl=json.load(open('timeline.json')); SR=24000; N=int(tl['T']*SR)+SR
rng=np.random.default_rng(7)
voice=np.zeros(N)
for i,l in enumerate(tl['lines']):
    a,sr=sf.read(f'l{i}.wav'); s=int(l['s']*SR); voice[s:s+len(a)]+=a
t=np.arange(N)/SR
# soft lo-fi bed: sine/triangle pad chords + light kick/hat at 96 bpm (original)
bpm=96; beat=60/bpm; bar=beat*4
chords=[[220.0,277.2,329.6,415.3],[185.0,233.1,277.2,349.2],[164.8,207.7,246.9,329.6],[196.0,246.9,293.7,370.0]]
bed=np.zeros(N)
for b in range(int(N/SR/bar)+1):
    s=int(b*bar*SR); L=int(bar*SR); tt=np.arange(L)/SR; env=np.minimum(1,tt/0.3)*np.exp(-tt*0.35)
    seg=sum(np.sin(2*np.pi*f*tt)+0.3*np.sin(2*np.pi*f*2*tt) for f in chords[b%4])*env*0.018
    seg+=np.sin(2*np.pi*chords[b%4][0]/2*tt)*env*0.05
    e=min(N,s+L); bed[s:e]+=seg[:e-s]
for k in range(int(N/SR/beat)+1):
    s=int(k*beat*SR)
    if k%2==0:
        L=int(0.25*SR); tt=np.arange(L)/SR; kick=np.sin(2*np.pi*(55+90*np.exp(-tt*30))*tt)*np.exp(-tt*14)*0.12
        e=min(N,s+L); bed[s:e]+=kick[:e-s]
    s2=int((k+0.5)*beat*SR); L=int(0.05*SR); tt=np.arange(L)/SR; hat=rng.standard_normal(L)*np.exp(-tt*90)*0.02
    e=min(N,s2+L); bed[s2:e]+=hat[:max(0,e-s2)]
env=np.convolve(np.abs(voice),np.ones(2400)/2400,'same'); bed*=1-0.55*np.clip(env*12,0,1)
sfx=np.zeros(N)
def add(at,seg):
    s=int(at*SR); e=min(N,s+len(seg));
    if s<N: sfx[s:e]+=seg[:e-s]
def tone(f,d,dec,v): tt=np.arange(int(d*SR))/SR; return np.sin(2*np.pi*f*tt)*np.exp(-tt*dec)*v
def coin(at): add(at,tone(2637,0.4,9,0.18)+tone(3951,0.4,12,0.1)); add(at+0.07,tone(3136,0.35,10,0.12))
def cash(at):
    L=int(0.08*SR); tt=np.arange(L)/SR; add(at,rng.standard_normal(L)*np.exp(-tt*60)*0.25)
    add(at+0.08,tone(2093,0.9,4,0.2)+tone(2637,0.9,4,0.14)+tone(3136,0.9,5,0.1))
def click(at): L=int(0.05*SR); tt=np.arange(L)/SR; add(at,(rng.standard_normal(L)*np.exp(-tt*150)*0.3+np.sin(2*np.pi*1800*tt)*np.exp(-tt*90)*0.2))
def pop(at): tt=np.arange(int(0.15*SR))/SR; add(at,np.sin(2*np.pi*np.cumsum(400+tt*3000)/SR)*np.exp(-tt*25)*0.18)
def whoosh(at): L=int(0.8*SR); tt=np.arange(L)/SR; n=np.convolve(rng.standard_normal(L),np.ones(8)/8,'same'); add(at,n*np.sin(np.pi*tt/0.8)*0.12)
def hum(a,b):
    L=int((b-a)*SR); tt=np.arange(L)/SR; env=np.minimum(1,tt/0.2)*np.minimum(1,(b-a-tt)/0.2)
    add(a,(np.sign(np.sin(2*np.pi*28*tt))*0.5+np.sin(2*np.pi*56*tt))*env*0.035+rng.standard_normal(L)*env*0.012)
F={'coin':coin,'cash':cash,'click':click,'pop':pop,'whoosh':whoosh,'hum':hum}
for x in tl['sfx']: F[x[0]](*x[1:])
mix=voice*1.0+bed+sfx; mix/=max(1,np.abs(mix).max()/0.95)
sf.write('mix.wav',mix[:int(tl['T']*SR)],SR)
