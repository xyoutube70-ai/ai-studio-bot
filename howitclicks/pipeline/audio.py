import json,numpy as np,soundfile as sf
tl=json.load(open('timeline.json')); SR=24000; N=int(tl['T']*SR)+SR
voice=np.zeros(N); 
for i,l in enumerate(tl['lines']):
    a,sr=sf.read(f'l{i}.wav'); s=int(l['s']*SR); voice[s:s+len(a)]+=a
t=np.arange(N)/SR
# chiptune bed: square-ish arpeggio C-E-G-B / A-C-E-G, 8th notes at 112bpm
def sq(f,tt): return np.sign(np.sin(2*np.pi*f*tt))*0.5+0.5*np.sin(2*np.pi*f*tt)
bed=np.zeros(N); step=60/112/2
prog=[[261.6,329.6,392.0,493.9],[220.0,261.6,329.6,392.0],[174.6,220.0,261.6,329.6],[196.0,246.9,293.7,392.0]]
k=0;pos=0
while pos<N:
    bar=(k//8)%4; f=prog[bar][k%4]*(2 if k%8>=4 else 1)
    L=int(step*SR); tt=np.arange(L)/SR; env=np.exp(-tt*9)
    seg=sq(f,tt)*env*0.06
    if k%8==0: seg+=np.sin(2*np.pi*prog[bar][0]/2*tt)*np.exp(-tt*3)*0.10  # bass
    e=min(N,pos+L); bed[pos:e]+=seg[:e-pos]; pos+=L; k+=1
# optional bed mute ranges (when the object itself plays music, e.g. music box)
for a,b in tl.get('bed_mute',[]):
    m=np.clip(np.minimum((t-a)/0.3,(b-t)/0.4),0,1); bed*=1-0.85*m
# duck under voice
env=np.convolve(np.abs(voice),np.ones(2400)/2400,'same'); duck=1-0.6*np.clip(env*12,0,1); bed*=duck
sfx=np.zeros(N)
def click(at,vol=0.5,pitch=2200):
    s=int(at*SR); L=int(0.06*SR); tt=np.arange(L)/SR
    c=(np.random.randn(L)*np.exp(-tt*120)*0.6+np.sin(2*np.pi*pitch*tt)*np.exp(-tt*80))*vol
    sfx[s:s+L]+=c[:max(0,min(L,N-s))]
def blip(at):
    s=int(at*SR); L=int(0.12*SR); tt=np.arange(L)/SR; f=880+tt*4000
    sfx[s:s+L]+=np.sign(np.sin(2*np.pi*np.cumsum(f)/SR))*np.exp(-tt*25)*0.12
for sn in tl['snaps']: click(sn,0.55,1800); blip(sn+0.02)
for c in tl.get('click_sfx',tl['clicks']): click(c,0.7,2600); click(c+0.12,0.4,1500)
for c in tl.get('ticks',[]): click(c,0.4,2900)
for r in tl.get('ratchet',[]): click(r,0.22,3400)
# whoosh at explode
s=int(tl['explode'][0]*SR); L=int(0.9*SR); tt=np.arange(L)/SR
sfx[s:s+L]+=np.random.randn(L)*np.sin(np.pi*tt/0.9)*0.08
# optional water sounds (toilet flush etc.): whoosh = rushing water, plop = drop, hiss = refill ranges
rng=np.random.default_rng(7)
def lp(x,k): return np.convolve(x,np.ones(k)/k,'same')
for w in tl.get('whoosh',[]):
    s=int(w*SR); L=int(2.6*SR); tt=np.arange(L)/SR; e=np.minimum(1,tt/0.15)*np.exp(-np.maximum(0,tt-0.6)*1.6)
    seg=lp(rng.standard_normal(L),6)*e*0.22; seg+=np.sin(2*np.pi*(90+40*np.sin(tt*9))*tt)*e*0.05; sfx[s:s+L]+=seg[:max(0,min(L,N-s))]
for p in tl.get('plop',[]):
    s=int(p*SR); L=int(0.25*SR); tt=np.arange(L)/SR; f=300+900*np.exp(-tt*25)
    sfx[s:s+L]+=(np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt*18)*0.35)[:max(0,min(L,N-s))]
for a,b in tl.get('hiss',[]):
    s=int(a*SR); L=int((b-a)*SR); tt=np.arange(L)/SR; e=np.minimum(1,tt/0.4)*np.minimum(1,(L/SR-tt)/0.3)
    hp=rng.standard_normal(L); hp=hp-lp(hp,3); sfx[s:s+L]+=(hp*e*0.035)[:max(0,min(L,N-s))]
# optional bell strikes (bicycle bell etc.): bright inharmonic partials with slow decay and a little beating
for d in tl.get('dings',[]):
    s=int(d*SR); L=int(2.2*SR); tt=np.arange(L)/SR
    seg=sum(a*np.exp(-tt*k)*(np.sin(2*np.pi*f*tt)+0.6*np.sin(2*np.pi*(f*1.003)*tt)) for f,a,k in [(2150,0.30,2.2),(4300,0.10,4.0),(5930,0.08,5.0),(9100,0.03,8.0)])
    seg+=rng.standard_normal(L)*np.exp(-tt*200)*0.15
    sfx[s:s+L]+=seg[:max(0,min(L,N-s))]
# optional spray bursts (spray bottle etc.): bright high-passed noise, fast attack, ~0.7 s decay
for p in tl.get('spray',[]):
    s=int(p*SR); L=int(0.8*SR); tt=np.arange(L)/SR; e=np.minimum(1,tt/0.02)*np.exp(-np.maximum(0,tt-0.15)*5)
    hp=rng.standard_normal(L); hp=hp-lp(hp,4); sfx[s:s+L]+=(hp*e*0.16)[:max(0,min(L,N-s))]
# optional music-box plinks [time, freq]: tuned steel tooth = bright fundamental + inharmonic overtones, soft pluck
for p,f in tl.get('plinks',[]):
    s=int(p*SR); L=int(1.8*SR); tt=np.arange(L)/SR; k=2.2+f/900
    seg=(np.sin(2*np.pi*f*tt)*np.exp(-tt*k)+0.25*np.sin(2*np.pi*f*2.76*tt)*np.exp(-tt*k*3)+0.08*np.sin(2*np.pi*f*5.4*tt)*np.exp(-tt*k*6))*np.minimum(1,tt/0.003)
    seg+=rng.standard_normal(L)*np.exp(-tt*600)*0.08
    sfx[s:s+L]+=(seg*0.16)[:max(0,min(L,N-s))]
mix=voice*1.0+bed+sfx; mix/=max(1,np.abs(mix).max()/0.95)
sf.write('mix.wav',mix[:int(tl['T']*SR)],SR)
