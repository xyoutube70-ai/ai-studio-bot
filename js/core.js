'use strict';
/* Magnate FX · core
   helpers, market list, price feeds, indicators, Smart Money analysis, signal and backtest.
   Classic script: top-level names are shared with the other app scripts. */

/* ---------- helpers ---------- */
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const sgn=x=>x>0?1:x<0?-1:0;
const store={
  get(k,d){try{const v=localStorage.getItem('mfx.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},
  set(k,v){try{localStorage.setItem('mfx.'+k,JSON.stringify(v))}catch(e){}}
};
const TZ=-new Date().getTimezoneOffset()*60;
const UP='#1fc28b',DN='#ef4f59',GOLD='#e2b55c',BLUE='#4d8dff',VIO='#b18cff',GREY='#8b93a5';
const two=n=>String(n).padStart(2,'0');
const dt=t=>{const d=new Date(t*1000);return two(d.getDate())+'.'+two(d.getMonth()+1)+' '+two(d.getHours())+':'+two(d.getMinutes())};
const day=t=>{const d=new Date(t*1000);return two(d.getDate())+'.'+two(d.getMonth()+1)+'.'+d.getFullYear()};
const clock=ms=>{const d=new Date(ms);return two(d.getHours())+':'+two(d.getMinutes())+':'+two(d.getSeconds())};
const decFor=p=>!(p>0)?2:clamp(4-Math.floor(Math.log10(p)),0,6);
function fmt(p,d){
  if(p==null||!isFinite(p))return '—';
  const k=d!=null?d:(S.m&&S.m.dec!=null?S.m.dec:2);
  return Number(p).toLocaleString('en-US',{minimumFractionDigits:k,maximumFractionDigits:k});
}
const usd=(v,sign)=>{
  if(v==null||!isFinite(v))return '—';
  const s=v<0?'−':sign&&v>0?'+':'';
  return s+'$'+Math.abs(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
};
const sfmt=(v,d)=>v==null||!isFinite(v)?'—':(v>0?'+':v<0?'−':'')+fmt(Math.abs(v),d);
const sn=(v,d)=>(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(d==null?0:d);
const pct=(v,d)=>v==null||!isFinite(v)?'—':(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(d==null?2:d)+'%';
const wait=ms=>new Promise(r=>setTimeout(r,ms));

/* ---------- markets ---------- */
const CATS=[['fav','Sevimlilar'],['fx','Forex'],['metal','Metallar'],['energy','Energiya'],['index','Indekslar'],['stock','Aksiyalar'],['crypto','Kripto'],['other','Boshqa']];
const CAT_NAME=Object.fromEntries(CATS);
const mk=(id,name,sym,cat,hl,dec,cs,spr,x)=>Object.assign({id,name,sym,cat,hl,dec,cs,spr,q:'USD'},x||{});
const CURATED=[
  mk('XAUUSD','Oltin','XAU/USD','metal','xyz:GOLD',2,100,.3,{bn:'PAXGUSDT',lot:'1 lot = 100 unsiya'}),
  mk('XAGUSD','Kumush','XAG/USD','metal','xyz:SILVER',3,5000,.03,{lot:'1 lot = 5 000 unsiya'}),
  mk('XPTUSD','Platina','XPT/USD','metal','xyz:PLATINUM',1,100,1.2,{lot:'1 lot = 100 unsiya'}),
  mk('XPDUSD','Palladiy','XPD/USD','metal','xyz:PALLADIUM',2,100,2,{lot:'1 lot = 100 unsiya'}),
  mk('COPPER','Mis','COPPER','metal','xyz:COPPER',4,10000,.004,{lot:'1 lot = 10 000 funt'}),
  mk('EURUSD','Yevro / Dollar','EUR/USD','fx','xyz:EUR',4,100000,.0002,{lot:'1 lot = 100 000 EUR'}),
  mk('GBPUSD','Funt / Dollar','GBP/USD','fx','xyz:GBP',4,100000,.0002,{lot:'1 lot = 100 000 GBP'}),
  mk('USDJPY','Dollar / Yena','USD/JPY','fx','xyz:JPY',2,100000,.02,{q:'JPY',lot:'1 lot = 100 000 USD'}),
  mk('USOIL','Neft WTI','WTI','energy','xyz:CL',2,100,.04,{lot:'1 lot = 100 barrel'}),
  mk('UKOIL','Neft Brent','BRENT','energy','xyz:BRENTOIL',2,100,.04,{lot:'1 lot = 100 barrel'}),
  mk('NATGAS','Tabiiy gaz','NGAS','energy','xyz:NATGAS',3,10000,.006,{lot:'1 lot = 10 000 MMBtu'}),
  mk('US100','Nasdaq 100','US100','index','xyz:XYZ100',1,1,1.6,{lot:'1 lot = $1 har punktga'}),
  mk('US500','S&P 500','US500','index','xyz:SP500',1,1,.6,{lot:'1 lot = $1 har punktga'}),
  mk('JP225','Nikkei 225','JP225','index','xyz:JP225',0,1,10,{lot:'1 lot = $1 har punktga'})
];
[['AAPL','Apple'],['MSFT','Microsoft'],['NVDA','Nvidia'],['TSLA','Tesla'],['AMZN','Amazon'],['GOOGL','Alphabet (Google)'],['META','Meta'],
 ['AMD','AMD'],['NFLX','Netflix'],['AVGO','Broadcom'],['TSM','TSMC'],['ASML','ASML'],['ORCL','Oracle'],['INTC','Intel'],['MU','Micron'],
 ['PLTR','Palantir'],['COIN','Coinbase'],['MSTR','Strategy'],['HOOD','Robinhood'],['BABA','Alibaba'],['LLY','Eli Lilly'],['COST','Costco'],['ARM','Arm'],['IBM','IBM']]
  .forEach(([t,n])=>CURATED.push(mk(t,n,t,'stock','xyz:'+t,2,1,null,{lot:'1 lot = 1 aksiya'})));
[['BTC','Bitcoin'],['ETH','Ethereum'],['SOL','Solana'],['XRP','XRP'],['BNB','BNB'],['DOGE','Dogecoin'],['ADA','Cardano'],['AVAX','Avalanche'],
 ['LINK','Chainlink'],['LTC','Litecoin'],['TRX','Tron'],['SUI','Sui'],['HYPE','Hyperliquid'],['NEAR','Near'],['DOT','Polkadot'],['BCH','Bitcoin Cash'],['UNI','Uniswap'],['AAVE','Aave']]
  .forEach(([c,n])=>CURATED.push(mk(c+'USD',n,c+'/USD','crypto',c,null,1,null,{bn:c==='HYPE'?null:c+'USDT',lot:'1 lot = 1 '+c})));
const TVM=[
  ['AUDUSD','Avstraliya dollari / Dollar','AUD/USD','FX:AUDUSD','fx'],['USDCAD','Dollar / Kanada dollari','USD/CAD','FX:USDCAD','fx'],
  ['USDCHF','Dollar / Frank','USD/CHF','FX:USDCHF','fx'],['NZDUSD','NZ dollari / Dollar','NZD/USD','FX:NZDUSD','fx'],
  ['EURJPY','Yevro / Yena','EUR/JPY','FX:EURJPY','fx'],['GBPJPY','Funt / Yena','GBP/JPY','FX:GBPJPY','fx'],
  ['EURGBP','Yevro / Funt','EUR/GBP','FX:EURGBP','fx'],['EURCHF','Yevro / Frank','EUR/CHF','FX:EURCHF','fx'],
  ['AUDJPY','Avstraliya dollari / Yena','AUD/JPY','FX:AUDJPY','fx'],['DXY','Dollar indeksi','DXY','TVC:DXY','index'],
  ['US30','Dow Jones 30','US30','FOREXCOM:DJI','index'],['GER40','DAX 40','GER40','XETR:DAX','index']
].map(([id,name,sym,tv,cat])=>({id,name,sym,cat,tv,dec:4}));
const DYN=[];
const MK_INDEX=new Map();
for(const m of CURATED.concat(TVM))MK_INDEX.set(m.id,m);
const mkById=id=>MK_INDEX.get(id)||null;
const allMarkets=()=>CURATED.concat(TVM,DYN);
const dexOf=m=>m&&m.hl&&m.hl.includes(':')?m.hl.split(':')[0]:'';
const HL_TAKEN=new Set(CURATED.map(m=>m.hl));
function addDynamic(dex,names){
  for(const name of names){
    const hl=dex?dex+':'+name:name;if(HL_TAKEN.has(hl))continue;
    const bare=dex?name:name.replace(/^k(?=[A-Z])/,'1000');
    let id=dex?bare:bare+'USD';if(MK_INDEX.has(id))id=(dex||'hl')+'.'+id;
    if(MK_INDEX.has(id))continue;
    const m={id,name:name,sym:dex?name:name+'/USD',cat:dex?'other':'crypto',hl,dec:null,cs:1,spr:null,q:'USD',dyn:true,lot:'1 lot = 1 birlik'};
    HL_TAKEN.add(hl);MK_INDEX.set(id,m);DYN.push(m);
  }
}
/* fills price precision and spread from the first known price */
function prep(m,price){
  if(m.dec==null&&price>0)m.dec=decFor(price);
  if(m.spr==null&&price>0){const tick=10**-(m.dec==null?2:m.dec);m.spr=Math.max(2*tick,price*(m.cat==='crypto'?.0002:.0003))}
}
function quoteOf(m,mid){
  if(!(mid>0))return null;prep(m,mid);
  const tick=10**-m.dec,half=Math.max(tick,Math.round(m.spr/2/tick)*tick),r=v=>Math.round(v/tick)*tick;
  return{mid,bid:r(mid-half),ask:r(mid+half)};
}

/* ---------- timeframes ---------- */
const TFS=[{id:'1m',label:'1m',sec:60,tv:'1'},{id:'5m',label:'5m',sec:300,tv:'5'},{id:'15m',label:'15m',sec:900,tv:'15'},{id:'30m',label:'30m',sec:1800,tv:'30'},
  {id:'1h',label:'1H',sec:3600,tv:'60'},{id:'4h',label:'4H',sec:14400,tv:'240'},{id:'1d',label:'1D',sec:86400,tv:'D'},{id:'1w',label:'1W',sec:604800,tv:'W'}];
const tfById=id=>TFS.find(t=>t.id===id);
const MTF_IDS=['15m','1h','4h','1d','1w'];
const COUNT=1500;

/* ---------- network ---------- */
const HL='https://api.hyperliquid.xyz/info';
const NET={hlUntil:0};
async function getJSON(url,opts,ms){
  const ac=new AbortController();const t=setTimeout(()=>ac.abort(),ms||12000);
  try{
    const r=await fetch(url,Object.assign({},opts,{signal:ac.signal}));
    if(r.status===429&&url===HL)NET.hlUntil=Date.now()+8000;
    if(!r.ok)throw new Error('HTTP '+r.status);
    return await r.json();
  }finally{clearTimeout(t)}
}
async function hlPost(body,ms){
  const gap=NET.hlUntil-Date.now();if(gap>0)await wait(gap);
  return getJSON(HL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)},ms);
}
async function fromHL(coin,tf,count){
  const end=Date.now(),start=end-count*tf.sec*1000;let err;
  for(let a=0;a<2;a++){
    try{
      const r=await hlPost({type:'candleSnapshot',req:{coin,interval:tf.id,startTime:start,endTime:end}});
      if(!Array.isArray(r)||!r.length)throw new Error('boʻsh javob');
      return r.map(k=>({t:Math.floor(k.t/1000),o:+k.o,h:+k.h,l:+k.l,c:+k.c,v:+k.v}));
    }catch(e){err=e;await wait(1200)}
  }
  throw err;
}
async function fromBN(sym,tf,count){
  let out=[],end=null;
  while(out.length<count){
    const lim=Math.min(1000,count-out.length);
    const a=await getJSON('https://data-api.binance.vision/api/v3/klines?symbol='+sym+'&interval='+tf.id+'&limit='+lim+(end?'&endTime='+end:''));
    if(!Array.isArray(a)||!a.length)break;
    out=a.map(k=>({t:Math.floor(k[0]/1000),o:+k[1],h:+k[2],l:+k[3],c:+k[4],v:+k[5]})).concat(out);
    end=a[0][0]-1;if(a.length<lim)break;
  }
  if(!out.length)throw new Error('boʻsh javob');
  return out;
}
function clean(rows){
  rows.sort((a,b)=>a.t-b.t);
  const out=[];for(const r of rows){if(!out.length||r.t>out[out.length-1].t)out.push(r);else if(r.t===out[out.length-1].t)out[out.length-1]=r}
  return out.filter(r=>isFinite(r.o)&&isFinite(r.c)&&r.h>0);
}
async function loadCandles(m,tf,count,prefer){
  const order=prefer==='bn'?['bn','hl']:['hl','bn'];let last;
  for(const s of order){
    try{
      if(s==='hl'&&m.hl)return{data:clean(await fromHL(m.hl,tf,count)),src:'Hyperliquid',srcFull:'Hyperliquid · '+m.hl,srcId:'hl'};
      if(s==='bn'&&m.bn)return{data:clean(await fromBN(m.bn,tf,count)),src:'Binance',srcFull:m.cat==='crypto'?'Binance · '+m.bn:'Binance · PAXG/USDT (oltin tokeni)',srcId:'bn'};
    }catch(e){last=e}
  }
  throw last||new Error('manba yoʻq');
}

/* ---------- live price feed (all markets of a Hyperliquid exchange in one request) ---------- */
const Feed={px:{},loaded:{},fails:0,ok:0,timer:null,subs:[],want:new Set(),
  on(f){this.subs.push(f)},
  of(m){const p=m&&m.hl?this.px[m.hl]:null;return p&&Date.now()-p.t<90000?p:null},
  async load(dex){
    const r=await hlPost(dex?{type:'metaAndAssetCtxs',dex}:{type:'metaAndAssetCtxs'},10000);
    const meta=r[0],ctx=r[1],now=Date.now(),names=[];
    meta.universe.forEach((u,i)=>{
      const c=ctx[i];if(!c||u.isDelisted)return;
      const mark=+c.markPx;if(!(mark>0))return;
      const hl=dex?(u.name.includes(':')?u.name:dex+':'+u.name):u.name;
      this.px[hl]={mark,prev:+c.prevDayPx||null,vol:+c.dayNtlVlm||0,t:now};
      names.push(u.name.includes(':')?u.name.split(':')[1]:u.name);
    });
    if(!this.loaded[dex]){this.loaded[dex]=true;addDynamic(dex,names)}
  },
  dexes(){
    const s=new Set(this.want);
    for(const id of favs())s.add(dexOf(mkById(id)));
    for(const p of ACC.pos.concat(ACC.ord))s.add(dexOf(mkById(p.sym)));
    if(S.m&&S.m.hl)s.add(dexOf(S.m));
    if(!s.size)s.add('xyz');
    return s;
  },
  async ensure(dex){if(!this.loaded[dex]){this.want.add(dex);try{await this.load(dex)}catch(e){}}},
  async tick(){
    clearTimeout(this.timer);
    if(!document.hidden){
      try{for(const dx of this.dexes())await this.load(dx);this.fails=0;this.ok=Date.now()}
      catch(e){this.fails++}
      for(const f of this.subs){try{f()}catch(e){console.error(e)}}
    }
    this.timer=setTimeout(()=>this.tick(),this.fails?Math.min(30000,8000*2**this.fails):8000);
  }
};

/* ---------- indicators ---------- */
function ema(src,n){
  const out=new Array(src.length).fill(null);let st=src.findIndex(v=>v!=null);
  if(st<0||src.length-st<n)return out;
  let s=0;for(let i=st;i<st+n;i++)s+=src[i];let p=s/n;out[st+n-1]=p;const k=2/(n+1);
  for(let i=st+n;i<src.length;i++){p=src[i]*k+p*(1-k);out[i]=p}
  return out;
}
function sma(src,n){
  const out=new Array(src.length).fill(null);let s=0,run=0;
  for(let i=0;i<src.length;i++){
    const v=src[i];if(v==null){s=0;run=0;continue}
    s+=v;run++;if(run>n){s-=src[i-n];run=n}
    if(run===n)out[i]=s/n;
  }
  return out;
}
function rsi(c,n){
  const out=new Array(c.length).fill(null);if(c.length<=n)return out;
  let g=0,l=0;for(let i=1;i<=n;i++){const d=c[i]-c[i-1];if(d>0)g+=d;else l-=d}
  g/=n;l/=n;out[n]=l===0?100:100-100/(1+g/l);
  for(let i=n+1;i<c.length;i++){const d=c[i]-c[i-1];g=(g*(n-1)+(d>0?d:0))/n;l=(l*(n-1)+(d<0?-d:0))/n;out[i]=l===0?100:100-100/(1+g/l)}
  return out;
}
function atr(h,l,c,n){
  const out=new Array(c.length).fill(null);if(c.length<n+1)return out;
  const tr=h.map((x,i)=>i===0?x-l[i]:Math.max(x-l[i],Math.abs(x-c[i-1]),Math.abs(l[i]-c[i-1])));
  let s=0;for(let i=1;i<=n;i++)s+=tr[i];let p=s/n;out[n]=p;
  for(let i=n+1;i<c.length;i++){p=(p*(n-1)+tr[i])/n;out[i]=p}
  return out;
}
function macd(c){
  const f=ema(c,12),s=ema(c,26);
  const line=c.map((_,i)=>f[i]!=null&&s[i]!=null?f[i]-s[i]:null);
  const sig=ema(line,9);
  const hist=line.map((v,i)=>v!=null&&sig[i]!=null?v-sig[i]:null);
  return{line,sig,hist};
}
function adx(h,l,c,n){
  const len=c.length,out=new Array(len).fill(null);if(len<2*n+2)return out;
  let tS=0,pS=0,mS=0;const dx=[];
  for(let i=1;i<len;i++){
    const up=h[i]-h[i-1],dn=l[i-1]-l[i];
    const pd=up>dn&&up>0?up:0,md=dn>up&&dn>0?dn:0;
    const tr=Math.max(h[i]-l[i],Math.abs(h[i]-c[i-1]),Math.abs(l[i]-c[i-1]));
    if(i<=n){tS+=tr;pS+=pd;mS+=md;if(i<n)continue}
    else{tS=tS-tS/n+tr;pS=pS-pS/n+pd;mS=mS-mS/n+md}
    const p=tS?100*pS/tS:0,m=tS?100*mS/tS:0;
    dx.push({i,d:p+m?100*Math.abs(p-m)/(p+m):0});
  }
  if(dx.length<n)return out;
  let s=0;for(let k=0;k<n;k++)s+=dx[k].d;let a=s/n;out[dx[n-1].i]=a;
  for(let k=n;k<dx.length;k++){a=(a*(n-1)+dx[k].d)/n;out[dx[k].i]=a}
  return out;
}
function bands(c,n,k){
  const m=sma(c,n),len=c.length,up=new Array(len).fill(null),lo=up.slice(),w=up.slice();
  for(let i=n-1;i<len;i++){
    if(m[i]==null)continue;let v=0;
    for(let j=i-n+1;j<=i;j++){const d=c[j]-m[i];v+=d*d}
    const sd=Math.sqrt(v/n);up[i]=m[i]+k*sd;lo[i]=m[i]-k*sd;w[i]=m[i]?(up[i]-lo[i])/m[i]:null;
  }
  return{m,up,lo,w};
}
function stoch(h,l,c,kn,sm,dn){
  const len=c.length,raw=new Array(len).fill(null);
  for(let i=kn-1;i<len;i++){
    let hh=-Infinity,ll=Infinity;for(let j=i-kn+1;j<=i;j++){if(h[j]>hh)hh=h[j];if(l[j]<ll)ll=l[j]}
    raw[i]=hh>ll?100*(c[i]-ll)/(hh-ll):50;
  }
  const k=sma(raw,sm),d=sma(k,dn);
  return{k,d};
}
function vwap(d){
  const out=new Array(d.length).fill(null);let pv=0,vv=0,dayKey=null;
  for(let i=0;i<d.length;i++){
    const x=d[i],k=Math.floor((x.t+TZ)/86400);
    if(k!==dayKey){dayKey=k;pv=0;vv=0}
    const tp=(x.h+x.l+x.c)/3;pv+=tp*(x.v||0);vv+=x.v||0;out[i]=vv>0?pv/vv:tp;
  }
  return out;
}
function supertrend(h,l,c,n,mult){
  const a=atr(h,l,c,n),len=c.length,line=new Array(len).fill(null),dir=new Array(len).fill(0);
  let fu=null,fl=null,d=1;
  for(let i=0;i<len;i++){
    if(a[i]==null)continue;
    const hl2=(h[i]+l[i])/2;let bu=hl2+mult*a[i],bl=hl2-mult*a[i];
    if(fu!=null){
      bu=bu<fu||c[i-1]>fu?bu:fu;
      bl=bl>fl||c[i-1]<fl?bl:fl;
      d=d===-1?(c[i]>bu?1:-1):(c[i]<bl?-1:1);
    }
    fu=bu;fl=bl;line[i]=d===1?bl:bu;dir[i]=d;
  }
  return{line,dir};
}
function psar(h,l,step,max){
  const len=h.length,out=new Array(len).fill(null);if(len<3)return out;
  let up=h[1]>=h[0],af=step,ep=up?h[1]:l[1],sar=up?l[0]:h[0];
  for(let i=1;i<len;i++){
    sar=sar+af*(ep-sar);
    if(up){
      sar=Math.min(sar,l[i-1],i>1?l[i-2]:l[i-1]);
      if(l[i]<sar){up=false;sar=ep;ep=l[i];af=step}
      else if(h[i]>ep){ep=h[i];af=Math.min(max,af+step)}
    }else{
      sar=Math.max(sar,h[i-1],i>1?h[i-2]:h[i-1]);
      if(h[i]>sar){up=true;sar=ep;ep=h[i];af=step}
      else if(l[i]<ep){ep=l[i];af=Math.min(max,af+step)}
    }
    out[i]=sar;
  }
  return out;
}
function heikin(d){
  const out=[];let po=null,pc=null;
  for(const x of d){
    const c=(x.o+x.h+x.l+x.c)/4,o=po==null?(x.o+x.c)/2:(po+pc)/2;
    out.push({t:x.t,o,h:Math.max(x.h,o,c),l:Math.min(x.l,o,c),c});po=o;pc=c;
  }
  return out;
}

/* ---------- smart money concepts ---------- */
function pivots(h,l,L){
  const ph=[],pl=[];
  for(let i=L;i<h.length-L;i++){
    let isH=true,isL=true;
    for(let k=i-L;k<=i+L&&(isH||isL);k++){
      if(k===i)continue;
      if(h[k]>h[i]||(h[k]===h[i]&&k<i))isH=false;
      if(l[k]<l[i]||(l[k]===l[i]&&k<i))isL=false;
    }
    if(isH)ph.push({i,p:h[i]});if(isL)pl.push({i,p:l[i]});
  }
  return{ph,pl,L};
}
function structure(I,L){
  const {h,l,c}=I,n=c.length,pv=pivots(h,l,L);
  const phAt=new Map(),plAt=new Map();
  for(const p of pv.ph)phAt.set(p.i+L,p);for(const p of pv.pl)plAt.set(p.i+L,p);
  let sh=null,sl=null,trend=0;
  const tr=new Array(n).fill(0),lastSH=new Array(n).fill(null),lastSL=new Array(n).fill(null),events=[],obs=[];
  for(let j=0;j<n;j++){
    if(phAt.has(j))sh=Object.assign({broken:false},phAt.get(j));
    if(plAt.has(j))sl=Object.assign({broken:false},plAt.get(j));
    if(sh&&!sh.broken&&c[j]>sh.p){
      const type=trend===-1?'CHoCH':'BOS';trend=1;sh.broken=true;
      events.push({dir:1,type,pi:sh.i,bi:j,p:sh.p});
      let k=sh.i;for(let q=sh.i;q<j;q++)if(l[q]<l[k])k=q;
      obs.push({dir:1,i:k,bi:j,top:h[k],bot:l[k],end:null});
    }
    if(sl&&!sl.broken&&c[j]<sl.p){
      const type=trend===1?'CHoCH':'BOS';trend=-1;sl.broken=true;
      events.push({dir:-1,type,pi:sl.i,bi:j,p:sl.p});
      let k=sl.i;for(let q=sl.i;q<j;q++)if(h[q]>h[k])k=q;
      obs.push({dir:-1,i:k,bi:j,top:h[k],bot:l[k],end:null});
    }
    for(const o of obs){
      if(o.end!=null||o.bi>=j)continue;
      if(o.dir===1&&c[j]<o.bot)o.end=j;
      else if(o.dir===-1&&c[j]>o.top)o.end=j;
    }
    tr[j]=trend;lastSH[j]=sh?sh.p:null;lastSL[j]=sl?sl.p:null;
  }
  return{trend:tr,lastSH,lastSL,events,obs,pv};
}
function fvgs(I){
  const {h,l,atr:a}=I,n=h.length,out=[];
  for(let i=2;i<n;i++){
    const th=(a[i]||0)*0.15;
    if(l[i]>h[i-2]&&l[i]-h[i-2]>th)out.push({dir:1,i:i-1,top:l[i],bot:h[i-2],end:null});
    else if(h[i]<l[i-2]&&l[i-2]-h[i]>th)out.push({dir:-1,i:i-1,top:l[i-2],bot:h[i],end:null});
  }
  for(const g of out){
    for(let j=g.i+2;j<n;j++){
      if(g.dir===1&&l[j]<=g.bot){g.end=j;break}
      if(g.dir===-1&&h[j]>=g.top){g.end=j;break}
    }
  }
  return out;
}
function levels(I,price,a){
  const pv=pivots(I.h,I.l,10);
  const pts=pv.ph.concat(pv.pl).map(x=>x.p).sort((x,y)=>x-y);
  const tol=(a||price*0.002)*0.6,cl=[];
  for(const p of pts){const k=cl[cl.length-1];if(k&&p-k.max<=tol){k.s+=p;k.n++;k.max=p}else cl.push({s:p,n:1,max:p})}
  const lv=cl.map(k=>({p:k.s/k.n,n:k.n}));
  return{above:lv.filter(x=>x.p>price).sort((x,y)=>x.p-y.p).slice(0,2),below:lv.filter(x=>x.p<price).sort((x,y)=>y.p-x.p).slice(0,2)};
}
/* equal highs / equal lows that price has not taken yet = resting liquidity */
function liquidity(A,price,a){
  const I=A.I,n=I.c.length,pv=A.inner,tol=(a||price*0.002)*0.25,out={above:null,below:null};
  const scan=(pts,dir)=>{
    const recent=pts.filter(p=>p.i>n-160);
    for(let x=recent.length-1;x>0;x--)for(let y=x-1;y>=0&&y>=x-6;y--){
      const p1=recent[x],p2=recent[y];if(Math.abs(p1.p-p2.p)>tol)continue;
      const lvl=dir>0?Math.max(p1.p,p2.p):Math.min(p1.p,p2.p);let taken=false;
      for(let j=p1.i+1;j<n;j++)if(dir>0?I.h[j]>lvl:I.l[j]<lvl){taken=true;break}
      if(!taken)return{p:lvl,i:p1.i};
    }
    return null;
  };
  out.above=scan(pv.ph,1);out.below=scan(pv.pl,-1);
  return out;
}
function computeAll(d){
  const I={o:d.map(x=>x.o),h:d.map(x=>x.h),l:d.map(x=>x.l),c:d.map(x=>x.c)};
  I.e20=ema(I.c,20);I.e50=ema(I.c,50);I.e200=ema(I.c,200);
  I.rsi=rsi(I.c,14);I.atr=atr(I.h,I.l,I.c,14);I.macd=macd(I.c);I.adx=adx(I.h,I.l,I.c,14);
  I.st=supertrend(I.h,I.l,I.c,10,3);I.sto=stoch(I.h,I.l,I.c,14,3,3);I.bb=bands(I.c,20,2);
  return{I,st:structure(I,5),inner:pivots(I.h,I.l,3),fvg:fvgs(I)};
}

/* ---------- scoring ---------- */
const W={trend:30,str:25,mom:20,mtf:15,zone:10};
function comps(A,j){
  const I=A.I,c=I.c[j],e20=I.e20[j],e50=I.e50[j],e200=I.e200[j];
  let trend=null;
  if(e50!=null&&e20!=null)trend=e200!=null?0.4*sgn(c-e200)+0.35*sgn(e20-e50)+0.25*sgn(e50-e200):0.5*sgn(c-e50)+0.5*sgn(e20-e50);
  const ax=I.adx[j],sF=ax==null?1:0.5+0.5*clamp((ax-15)/20,0,1);
  if(trend!=null)trend*=sF;
  const str=A.st.trend[j]*sF;
  let mom=null;const r=I.rsi[j],mh=I.macd.hist[j],ml=I.macd.line[j];
  if(r!=null&&mh!=null){let rp=clamp((r-50)/20,-1,1);if(r>75)rp=0.2;if(r<25)rp=-0.2;mom=0.5*rp+0.5*(0.5*sgn(mh)+0.5*sgn(ml))}
  let zone=null;const hi=A.st.lastSH[j],lo=A.st.lastSL[j];
  if(hi!=null&&lo!=null&&hi>lo)zone=clamp((0.5-(c-lo)/(hi-lo))*2,-1,1);
  return{trend,str,mom,zone};
}
function scoreOf(cp,mtf,en){
  let s=0,w=0;
  const add=(k,v)=>{if(v==null||(en&&!en[k]))return;s+=W[k]*v;w+=W[k]};
  add('trend',cp.trend);add('str',cp.str);add('mom',cp.mom);add('zone',cp.zone);add('mtf',mtf);
  return w?100*s/w:0;
}
const verdict=s=>s>=50?['KUCHLI SOTIB OLISH','up']:s>=20?['SOTIB OLISH','up']:s<=-50?['KUCHLI SOTISH','dn']:s<=-20?['SOTISH','dn']:['NEYTRAL','mute'];
function htfEval(d){
  const A=computeAll(d),j=d.length-1,I=A.I;
  const e50=I.e50[j],e200=I.e200[j],c=I.c[j];
  let v=null;
  if(e200!=null)v=0.5*sgn(c-e200)+0.25*sgn(e50-e200)+0.25*A.st.trend[j];
  else if(e50!=null)v=0.6*sgn(c-e50)+0.4*A.st.trend[j];
  return{v,rsi:I.rsi[j]};
}
const arrow=v=>v==null?'…':v>0.25?'↑':v<-0.25?'↓':'↔';

/* ---------- live analysis + signal ---------- */
function activeZones(dir){
  const A=S.A;
  const ob=A.st.obs.filter(o=>o.end==null&&o.dir===dir).map(o=>Object.assign({kind:'OB'},o));
  const fg=A.fvg.filter(g=>g.end==null&&g.dir===dir).map(g=>Object.assign({kind:'FVG'},g));
  return ob.concat(fg);
}
function higherTFs(){const k=TFS.findIndex(t=>t.id===S.tf.id);return MTF_IDS.map(tfById).filter(t=>TFS.indexOf(t)>k)}
function analyze(){
  const d=S.data,A=S.A,j=d.length-1,I=A.I,price=I.c[j],a=I.atr[j]||price*0.003;
  const cp=comps(A,j);
  const hv=higherTFs().map(t=>S.mtf[t.id]&&S.mtf[t.id].v).filter(v=>v!=null);
  const mtf=hv.length?hv.reduce((x,y)=>x+y,0)/hv.length:null;
  const score=scoreOf(cp,mtf);
  const ev=A.st.events[A.st.events.length-1]||null;
  const hi=A.st.lastSH[j],lo=A.st.lastSL[j];
  const an={score,cp,mtf,price,atr:a,ev,j,rsi:I.rsi[j],mh:I.macd.hist[j],ml:I.macd.line[j],adx:I.adx[j],e20:I.e20[j],e50:I.e50[j],e200:I.e200[j],hi,lo,
    pos:hi!=null&&lo!=null&&hi>lo?(price-lo)/(hi-lo):null,lv:levels(I,price,a),liq:liquidity(A,price,a)};
  S.an=an;S.sig=makeSignal(an);
}
function swingSL(dir,price,a,j){
  const piv=dir>0?S.A.inner.pl:S.A.inner.ph;let ref=null;
  for(let k=piv.length-1;k>=0;k--){const q=piv[k];if(q.i+3>j)continue;if(dir>0?q.p<price:q.p>price){ref=q.p;break}}
  if(ref==null)return null;
  let sl=ref-dir*0.25*a;const ds=Math.abs(price-sl);
  if(ds<a)sl=price-dir*a;else if(ds>3*a)sl=price-dir*1.5*a;
  return sl;
}
function makeSignal(an){
  const p=S.p,j=an.j,price=an.price,a=an.atr;
  let dir=an.score>=p.thr?1:an.score<=-p.thr?-1:0;
  if((p.side==='long'&&dir<0)||(p.side==='short'&&dir>0))dir=0;
  if(!dir){
    const pv=S.A.st.pv,L=pv.L;let up=null,dn=null;
    for(let k=pv.ph.length-1;k>=0;k--){const q=pv.ph[k];if(q.i+L>j)continue;if(q.p>price){up=q.p;break}}
    for(let k=pv.pl.length-1;k>=0;k--){const q=pv.pl[k];if(q.i+L>j)continue;if(q.p<price){dn=q.p;break}}
    if(up==null&&an.lv.above[0])up=an.lv.above[0].p;
    if(dn==null&&an.lv.below[0])dn=an.lv.below[0].p;
    return{dir:0,up,dn};
  }
  let sl=null,slKind=p.slAtr+'×ATR';
  if(p.slMode==='str'){sl=swingSL(dir,price,a,j);slKind='swing'}
  if(sl==null){sl=price-dir*(p.slMode==='str'?1.5:p.slAtr)*a;if(p.slMode==='str')slKind='1.5×ATR'}
  const dist=Math.abs(price-sl);
  const z=activeZones(dir).filter(z=>dir>0?z.top<price&&price-z.top<2*a:z.bot>price&&z.bot-price<2*a)
    .sort((x,y)=>dir>0?y.top-x.top:x.bot-y.bot)[0];
  return{dir,entry:price,sl,risk:dist,tp:[1,2,3].map(k=>price+dir*k*dist),lim:z?(dir>0?z.top:z.bot):null,limKind:z?z.kind:null,slKind};
}
function reasons(){
  const an=S.an,out=[],r=an.rsi;
  if(an.e200!=null)out.push(an.price>an.e200?['p','Narx EMA200 dan yuqorida — asosiy trend yuqoriga']:['n','Narx EMA200 dan pastda — asosiy trend pastga']);
  if(an.e20!=null&&an.e50!=null)out.push(an.e20>an.e50?['p','EMA20 EMA50 dan yuqorida — qisqa trend yuqoriga']:['n','EMA20 EMA50 dan pastda — qisqa trend pastga']);
  if(an.ev){const ago=an.j-an.ev.bi;out.push([an.ev.dir>0?'p':'n','Soʻnggi struktura: '+an.ev.type+' '+(an.ev.dir>0?'yuqoriga':'pastga')+' ('+(ago?ago+' sham oldin':'hozir')+', '+fmt(an.ev.p)+')'])}
  if(r!=null){const v=r.toFixed(0);
    if(r>=70)out.push(['n','RSI '+v+' — haddan tashqari sotib olingan, orqaga qaytish xavfi']);
    else if(r<=30)out.push(['p','RSI '+v+' — haddan tashqari sotilgan, sakrash ehtimoli']);
    else if(r>=55)out.push(['p','RSI '+v+' — xaridorlar kuchli']);
    else if(r<=45)out.push(['n','RSI '+v+' — sotuvchilar kuchli']);
    else out.push(['','RSI '+v+' — neytral'])}
  if(an.mh!=null)out.push(an.mh>0?['p','MACD gistogrammasi musbat — impuls yuqoriga']:['n','MACD gistogrammasi manfiy — impuls pastga']);
  if(an.adx!=null){const v=an.adx.toFixed(0);out.push(an.adx<18?['','ADX '+v+' — trend zaif, bozor yonbosh (flet)']:an.adx>=25?['','ADX '+v+' — trend kuchli']:['','ADX '+v+' — trend oʻrtacha'])}
  const hv=higherTFs().filter(t=>S.mtf[t.id]&&S.mtf[t.id].v!=null);
  if(hv.length)out.push([an.mtf>0.15?'p':an.mtf<-0.15?'n':'','Katta taymfreymlar: '+hv.map(t=>t.label+' '+arrow(S.mtf[t.id].v)).join(', ')]);
  if(an.pos!=null)out.push(an.pos<0.5?['p','Narx diskont zonasida (diapazonning arzon yarmi)']:['n','Narx premium zonasida (diapazonning qimmat yarmi)']);
  return out;
}

/* ---------- backtest ---------- */
const ALL_ON={trend:true,str:true,mom:true,zone:true};
const PRE={
  bal:{thr:35,slMode:'atr',slAtr:1.5,tpR:2,side:'both',en:ALL_ON},
  strong:{thr:55,slMode:'atr',slAtr:2,tpR:2,side:'both',en:ALL_ON},
  smc:{thr:25,slMode:'atr',slAtr:2.5,tpR:1.5,side:'both',en:{trend:false,str:true,mom:true,zone:true}},
  scalp:{thr:25,slMode:'atr',slAtr:1,tpR:1.5,side:'both',en:ALL_ON}
};
const PRE_NAME={bal:'Muvozanatli',strong:'Faqat kuchli signallar',smc:'SMC (struktura + zona)',scalp:'Tezkor (skalping)'};
function backtest(p){
  const A=S.A,I=A.I,d=S.data,n=d.length,sc=new Array(n).fill(null);
  if(!(p.en.trend||p.en.str||p.en.mom||p.en.zone))return{trades:[],err:'Kamida bitta koʻrsatkichni tanlang.'};
  for(let j=0;j<n;j++){const cp=comps(A,j);if(cp.trend==null||cp.mom==null||I.atr[j]==null)continue;sc[j]=scoreOf(cp,null,p.en)}
  const piv={1:A.inner.pl,'-1':A.inner.ph};
  const trades=[];let pos=null;
  const exitCheck=j=>{
    const b=d[j],hitSL=pos.dir>0?b.l<=pos.sl:b.h>=pos.sl,hitTP=pos.dir>0?b.h>=pos.tp:b.l<=pos.tp;
    if(hitSL||hitTP){pos.xi=j;pos.xp=hitSL?pos.sl:pos.tp;pos.r=hitSL?-1:p.tpR;trades.push(pos);pos=null}
  };
  for(let j=2;j<n;j++){
    if(pos){exitCheck(j);continue}
    const s1=sc[j-1],s0=sc[j-2];if(s1==null||s0==null)continue;
    let dir=0;
    if(s1>=p.thr&&s0<p.thr&&p.side!=='short')dir=1;
    else if(s1<=-p.thr&&s0>-p.thr&&p.side!=='long')dir=-1;
    if(!dir)continue;
    const a=I.atr[j-1],entry=d[j].o;let sl=entry-dir*p.slAtr*a;
    if(p.slMode==='str'){
      const list=piv[dir];let ref=null;sl=entry-dir*1.5*a;
      for(let k=list.length-1;k>=0;k--){const q=list[k];if(q.i+3>j-1)continue;if(dir>0?q.p<entry:q.p>entry){ref=q.p;break}}
      if(ref!=null){sl=ref-dir*0.25*a;const ds=Math.abs(entry-sl);if(ds<a)sl=entry-dir*a;else if(ds>3*a)sl=entry-dir*1.5*a}
    }
    const risk=Math.abs(entry-sl);if(!(risk>0))continue;
    pos={dir,ei:j,ep:entry,sl,tp:entry+dir*p.tpR*risk,risk,xi:null,xp:null,r:null};
    exitCheck(j);
  }
  const open=pos,closed=trades,wins=closed.filter(t=>t.r>0),loss=closed.filter(t=>t.r<=0);
  const gw=wins.reduce((s,t)=>s+t.r,0),gl=-loss.reduce((s,t)=>s+t.r,0);
  let eq=0,peak=0,dd=0,streak=0,ms=0;const curve=[0];
  for(const t of closed){eq+=t.r;curve.push(eq);peak=Math.max(peak,eq);dd=Math.max(dd,peak-eq);if(t.r<=0){streak++;ms=Math.max(ms,streak)}else streak=0}
  return{trades:closed,open,n:closed.length,wr:closed.length?wins.length/closed.length:0,pf:gl?gw/gl:(gw?Infinity:0),net:eq,avg:closed.length?eq/closed.length:0,dd,ms,curve,from:d[0].t,to:d[n-1].t,bars:n,p};
}
