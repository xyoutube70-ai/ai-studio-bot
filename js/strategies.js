'use strict';
/* Magnate FX · strategy engine
   60 well-known strategies as rules. Each one reads candles and returns signals (bar, direction, stop, target)
   plus the shapes to draw. Bar i only ever uses bars up to i, so past signals never move.
   Most rules are written for the buy side and run a second time on a mirrored chart for the sell side.
   Loaded by both pages and by the ranking worker; needs core.js. */

/* ---------- New York / London wall clock ---------- */
function sunday(y,m,k){
  if(k>0){const w=new Date(Date.UTC(y,m,1)).getUTCDay();return Date.UTC(y,m,1+(7-w)%7+(k-1)*7)/1000}
  return Date.UTC(y,m+1,-new Date(Date.UTC(y,m+1,0)).getUTCDay())/1000;
}
const DST_={};
function wallTime(t,z){
  const y=new Date(t*1000).getUTCFullYear(),k=DST_[y]||(DST_[y]={ny:[sunday(y,2,2)+25200,sunday(y,10,1)+21600],ld:[sunday(y,2,-1)+3600,sunday(y,9,-1)+3600]});
  const on=t>=k[z][0]&&t<k[z][1];
  return t+(z==='ny'?(on?-14400:-18000):(on?3600:0));
}

/* ---------- context: candles + cached indicators ---------- */
function mkCtx(d,m,sec,s){
  const n=d.length,C={d,m,sec,n,s:s||1,o:d.map(x=>x.o),h:d.map(x=>x.h),l:d.map(x=>x.l),c:d.map(x=>x.c),v:d.map(x=>x.v||0),t:d.map(x=>x.t)},M={};
  const memo=C.memo=(k,f)=>M[k]!==undefined?M[k]:(M[k]=f());
  C.ema=p=>memo('e'+p,()=>ema(C.c,p));C.sma=p=>memo('s'+p,()=>sma(C.c,p));C.rsi=p=>memo('r'+p,()=>rsi(C.c,p));
  C.atr=p=>memo('a'+p,()=>atr(C.h,C.l,C.c,p));
  C.a=i=>C.atr(14)[i]||Math.abs(C.c[i])*.002;
  C.st=()=>memo('st',()=>structure(C,5));
  C.pv=(L,R)=>memo('p'+L+'_'+R,()=>pivLR(C.h,C.l,L,R));
  C.wall=z=>memo('w'+z,()=>C.t.map(t=>wallTime(t,z)));
  C.min=(z,i)=>C.wall(z)[i]%86400/60;
  C.week=(z,i)=>Math.floor(C.wall(z)[i]/86400+4)%7;
  C.day=()=>memo('day',()=>m.cat==='crypto'?C.t.map(t=>Math.floor(t/86400)):C.wall('ny').map(t=>Math.floor((t+25200)/86400)));
  C.vw=()=>memo('vw',()=>{
    const v=[],sd=[],k=[],dk=C.day();let key=null,pv=0,vv=0,p2=0,q=0;
    for(let i=0;i<n;i++){
      if(dk[i]!==key){key=dk[i];pv=vv=p2=q=0}
      const p=(C.h[i]+C.l[i]+C.c[i])/3,w=C.v[i]||1e-9;pv+=p*w;vv+=w;p2+=p*p*w;
      v.push(pv/vv);sd.push(Math.sqrt(Math.max(0,p2/vv-(pv/vv)**2)));k.push(q++);
    }
    return{v,sd,k};
  });
  C.flip=()=>memo('flip',()=>mkCtx(d.map(x=>({t:x.t,o:-x.o,h:-x.l,l:-x.h,c:-x.c,v:x.v})),m,sec,-C.s));
  return C;
}
/* swing points: highest/lowest of L bars before and R bars after; usable from bar `at` */
function pivLR(h,l,L,R){
  const ph=[],pl=[];
  for(let i=L;i<h.length-R;i++){
    let a=true,b=true;
    for(let k=i-L;k<=i+R&&(a||b);k++){if(k<i){if(h[k]>=h[i])a=false;if(l[k]<=l[i])b=false}else if(k>i){if(h[k]>h[i])a=false;if(l[k]<l[i])b=false}}
    if(a)ph.push({i,p:h[i],at:i+R});if(b)pl.push({i,p:l[i],at:i+R});
  }
  return{ph,pl};
}
/* alternating swings, exactly as they were known when each one was confirmed */
function zigs(C,L,R,cb){
  const p=C.pv(L,R),ev=p.ph.map(x=>({i:x.i,p:x.p,at:x.at,k:1})).concat(p.pl.map(x=>({i:x.i,p:x.p,at:x.at,k:-1}))).sort((a,b)=>a.at-b.at||a.i-b.i),st=[];
  for(const e of ev){
    const q=st[st.length-1];
    if(q&&q.k===e.k){if((e.p-q.p)*e.k>0)st[st.length-1]=e;else continue}else st.push(e);
    cb(st,e.at);
  }
}
/* wall-clock sessions [a,b) in minutes; may cross midnight */
const sess=(C,z,a,b)=>C.memo('ss'+z+a+'_'+b,()=>{
  const out=[];let s=null;
  for(let i=0;i<C.n;i++){
    const m=C.min(z,i),on=a<b?m>=a&&m<b:m>=a||m<b;
    if(!on){s=null;continue}
    if(!s){s={i1:i,i2:i,hi:C.h[i],lo:C.l[i],wd:C.week(z,i)};out.push(s)}
    else{s.i2=i;s.hi=Math.max(s.hi,C.h[i]);s.lo=Math.min(s.lo,C.l[i])}
  }
  return out;
});

/* ---------- result builders ---------- */
const out=()=>({sig:[],lines:[],clouds:[],zones:[],segs:[],marks:[],poly:[],vb:[],prof:[],trail:null,out:null,exit:null});
const na=need=>Object.assign(out(),{na:need});
function put(C,R,i,sl,x,dir){
  dir=dir||1;const c=C.c[i],a=C.a(i),mn=Math.max(.5*a,(C.m.spr||0)*3);let k=(c-sl)*dir;
  if(!(k>0))return false;
  if(k<mn){sl=c-dir*mn;k=mn}
  if(k>8*a||(x.tp!=null&&(x.tp-c)*dir<(x.min||.8)*k))return false;
  R.sig.push(Object.assign({i,dir,sl},x));return true;
}
const line=(R,v,c,w,name,x)=>R.lines.push(Object.assign({v,c,w:w||1.5,name},x||{}));
const evSeg=(R,e)=>R.segs.push({i1:e.pi,p1:e.p,i2:e.bi,p2:e.p,d:e.dir,dash:e.type==='BOS'?[5,4]:null,label:e.type});
const mark=(R,i,p,text,pos,x)=>R.marks.push(Object.assign({i,p,text,pos:pos==null?-1:pos,d:1},x||{}));
const minOf=(a,i,j)=>{let m=Infinity;for(let k=Math.max(0,i);k<=j;k++)if(a[k]<m)m=a[k];return m};
const maxOf=(a,i,j)=>{let m=-Infinity;for(let k=Math.max(0,i);k<=j;k++)if(a[k]>m)m=a[k];return m};
const crossAt=(a,b,i)=>a[i]==null||b[i]==null||a[i-1]==null||b[i-1]==null?0:a[i-1]<=b[i-1]&&a[i]>b[i]?1:a[i-1]>=b[i-1]&&a[i]<b[i]?-1:0;
function fin(R){R.sig.sort((a,b)=>a.i-b.i);return R}
/* run the buy-side rules on the chart and on its mirror image */
function both(C,f,R){
  R=R||out();f(C,R);const Q=out();f(C.flip(),Q);
  for(const s of Q.sig)R.sig.push(Object.assign(s,{dir:-s.dir,sl:-s.sl,tp:s.tp!=null?-s.tp:null}));
  for(const z of Q.zones)R.zones.push(Object.assign(z,{top:-z.bot,bot:-z.top,dir:-z.dir}));
  for(const g of Q.segs)R.segs.push(Object.assign(g,{p1:-g.p1,p2:-g.p2,d:-(g.d||0)}));
  for(const k of Q.marks)R.marks.push(Object.assign(k,{p:-k.p,pos:-k.pos,d:-(k.d||0)}));
  for(const g of Q.poly)R.poly.push(Object.assign(g,{pts:g.pts.map(([i,p])=>[i,-p]),d:-(g.d||0)}));
  if(Q.trail)R.trail=Object.assign(R.trail||{},{'-1':Q.trail[1].map(v=>v==null?null:-v)});
  if(Q.out)R.out=Object.assign(R.out||{},{'-1':Q.out[1]});
  return fin(R);
}
/* first reaction inside a demand zone; ends when a candle closes below it */
function retest(C,z,from,to,ok){
  for(let j=from;j<Math.min(C.n,to);j++){
    if(C.c[j]<z.bot)return{dead:j};
    if(C.l[j]<=z.top&&C.c[j]>C.o[j]&&(!ok||ok(j)))return{j};
  }
  return{old:to<C.n};
}
function zone(R,z,i1,r,label,x){if(!r.dead&&!r.old)R.zones.push(Object.assign({i1,i2:r.j||null,top:z.top,bot:z.bot,dir:1,label},x||{}))}
const gaps=(C,up)=>C.memo('g'+up,()=>{
  const g=[],{o,h,l,c,n}=C;
  for(let i=2;i<n;i++){const a=C.a(i-1);
    if(up>0){if(l[i]-h[i-2]>.15*a&&c[i-1]-o[i-1]>.7*a)g.push({i,top:l[i],bot:h[i-2]})}
    else if(l[i-2]-h[i]>.15*a&&o[i-1]-c[i-1]>.7*a)g.push({i,top:l[i-2],bot:h[i]})}
  return g;
});
/* swing lows that a later candle pierced */
function pierced(C,L,Rr,gap,cb){
  for(const q of C.pv(L,Rr).pl)for(let j=q.at+1;j<Math.min(C.n,q.i+300);j++)if(C.l[j]<q.p){if(j-q.i>=gap)cb(q,j);break}
}
/* stop-and-reverse lines (Supertrend and relatives): a signal at each flip */
function flips(C,R,dir,stop,ok){
  for(let i=1;i<C.n;i++)if(dir[i]&&dir[i-1]&&dir[i]!==dir[i-1]&&(!ok||ok(i,dir[i])))put(C,R,i,stop(i,dir[i]),{},dir[i]);
  R.exit='opp';R.stopAt=stop;return fin(R);
}
const split=(R,v,dir,name,w)=>{line(R,v.map((x,i)=>dir[i]>0?x:null),UP,w||2,name);line(R,v.map((x,i)=>dir[i]<0?x:null),DN,w||2,'')};

/* ---------- the strategies ---------- */
const RUN={
  /* --- Smart Money / ICT --- */
  ob:C=>both(C,(C,R)=>{
    const s=C.st();for(const e of s.events)if(e.dir>0)evSeg(R,e);
    for(const b of s.obs){if(b.dir<0||b.top-b.bot>3.5*C.a(b.bi))continue;
      const r=retest(C,b,b.bi+1,b.bi+300,j=>s.trend[j]>0);
      if(r.j)put(C,R,r.j,Math.min(b.bot,C.l[r.j])-.25*C.a(r.j),{rr:2});
      zone(R,b,b.i,r,'OB')}
  }),
  fvg:C=>both(C,(C,R)=>{
    const s=C.st();
    for(const g of gaps(C,1)){const r=retest(C,g,g.i+1,g.i+80,j=>s.trend[j]>0);
      if(r.j)put(C,R,r.j,Math.min(g.bot,C.l[r.j])-.3*C.a(r.j),{rr:2});
      zone(R,g,g.i-1,r,'FVG')}
  }),
  ifvg:C=>both(C,(C,R)=>{
    for(const g of gaps(C,-1)){let k=g.i+1;const e=Math.min(C.n,g.i+60);while(k<e&&C.c[k]<=g.top)k++;if(k>=e)continue;
      const r=retest(C,g,k+1,k+40);
      if(r.j)put(C,R,r.j,Math.min(g.bot,C.l[r.j])-.3*C.a(r.j),{rr:2});
      zone(R,g,k,r,'IFVG')}
  }),
  breaker:C=>both(C,(C,R)=>{
    const s=C.st();
    for(const b of s.obs){if(b.dir>0||b.end==null||b.top-b.bot>3.5*C.a(b.end))continue;
      const r=retest(C,b,b.end+1,b.end+60,j=>s.trend[j]>0);
      if(r.j)put(C,R,r.j,Math.min(b.bot,C.l[r.j])-.25*C.a(r.j),{rr:2});
      zone(R,b,b.i,r,'Breaker')}
  }),
  sweep:C=>both(C,(C,R)=>pierced(C,8,4,10,(q,j)=>{
    if(C.c[j]<=q.p||q.p-C.l[j]<.05*C.a(j))return;
    if(put(C,R,j,C.l[j]-.25*C.a(j),{rr:2})){R.segs.push({i1:q.i,p1:q.p,i2:j,p2:q.p,c:GOLD,dash:[3,3],label:'Likvidlik'});mark(R,j,C.l[j],'Sweep')}
  })),
  ts:C=>both(C,(C,R)=>{
    let last=-9;
    for(let j=25;j<C.n;j++){let k=j-20;for(let q=j-20;q<j;q++)if(C.l[q]<=C.l[k])k=q;
      if(j-k<4||j-last<4||C.l[j]>=C.l[k]||C.c[j]<=C.l[k])continue;
      if(put(C,R,j,C.l[j]-.2*C.a(j),{rr:2})){last=j;R.segs.push({i1:k,p1:C.l[k],i2:j,p2:C.l[k],c:GOLD,dash:[3,3],label:'20 sham '+(C.s>0?'tubi':'choʻqqisi')})}}
  }),
  ict2022:C=>both(C,(C,R)=>{
    const hs=C.pv(2,2).ph;
    pierced(C,5,3,8,(q,s)=>{
      let b=s;const e=Math.min(C.n,s+4);while(b<e&&C.c[b]<=q.p)b++;if(b>=e)return;
      let sh=null;for(const x of hs){if(x.i>s)break;if(x.i>=s-20)sh=x}if(!sh)return;
      let m=b;const e2=Math.min(C.n,b+13);while(m<e2&&C.c[m]<=sh.p)m++;if(m>=e2)return;
      const g=gaps(C,1).filter(g=>g.i>s&&g.i<=m+1&&g.top<=C.c[Math.min(m,C.n-1)]+2*C.a(m)).pop();if(!g)return;
      const r=retest(C,g,Math.max(m,g.i)+1,m+24),lo=minOf(C.l,s,r.j||m);
      if(r.j&&!put(C,R,r.j,lo-.2*C.a(r.j),{rr:2}))return;
      if(r.dead||r.old)return;
      R.segs.push({i1:q.i,p1:q.p,i2:s,p2:q.p,c:GOLD,dash:[3,3],label:'Likvidlik'},{i1:sh.i,p1:sh.p,i2:m,p2:sh.p,d:1,label:'MSS'});
      zone(R,g,g.i-1,r,'FVG')});
  }),
  silver:C=>{
    if(C.sec>900)return na('5m');
    const W=[[180,240],[600,660],[840,900]];
    const R=out(),w=C.wall('ny'),from=C.t[C.n-1]-9*86400;let v=null;
    for(let i=0;i<C.n;i++){const m=C.min('ny',i),on=C.t[i]>from&&W.some(x=>m>=x[0]&&m<x[1]);if(on){if(v&&v.i2===i-1)v.i2=i;else{v={i1:i,i2:i,c:'rgba(226,181,92,.07)',label:'Silver Bullet'};R.vb.push(v)}}}
    return both(C,(C,R)=>{
      const st=C.memo('st3',()=>structure(C,3)),done={};
      for(const g of gaps(C,1)){const m=C.min('ny',g.i),x=W.find(x=>m>=x[0]&&m<x[1]);if(!x||st.trend[g.i]<=0)continue;
        if(C.m.cat!=='crypto'&&[0,6].includes(C.week('ny',g.i)))continue;
        const key=Math.floor(w[g.i]/86400)+'_'+x[0];if(done[key])continue;
        const r=retest(C,g,g.i+1,g.i+1+Math.ceil((x[1]+60-m)*60/C.sec));
        if(r.j&&put(C,R,r.j,minOf(C.l,g.i-2,r.j)-.1*C.a(r.j),{rr:2})){done[key]=1;zone(R,g,g.i-1,r,'FVG')}}
    },R);
  },
  po3:C=>{
    if(C.sec>3600)return na('15m');
    return both(C,(C,R)=>{
      for(const s of sess(C,'ny',1140,1440)){
        if(C.m.cat!=='crypto'&&(s.wd===5||s.wd===6))continue;
        if(C.s>0)R.zones.push({i1:s.i1,i2:s.i2,top:s.hi,bot:s.lo,dir:0,label:'Osiyo'});
        let lo=Infinity;
        for(let j=s.i2+1;j<C.n&&C.min('ny',j)<600;j++){
          if(C.l[j]<s.lo-.05*C.a(j))lo=Math.min(lo,C.l[j]);
          if(lo<Infinity&&C.c[j]>s.lo){
            const sl=lo-.2*C.a(j),x={rr:1.5,end:C.t[j]+(960-C.min('ny',j))*60};if((s.hi-C.c[j])>1.2*(C.c[j]-sl)){delete x.rr;x.tp=s.hi}
            if(put(C,R,j,sl,x))mark(R,j,lo,'Manipulyatsiya');break}
        }}
    });
  },
  crt:C=>both(C,(C,R)=>{
    for(let j=2;j<C.n;j++){const k=j-1,a=C.a(j);
      if(C.h[k]-C.l[k]<1.5*a||C.l[j]>=C.l[k]||C.c[j]<=C.l[k]||C.c[j]>=C.h[k])continue;
      if(put(C,R,j,C.l[j]-.1*a,{tp:C.h[k],min:1}))R.segs.push({i1:k,p1:C.h[k],i2:j+4,p2:C.h[k],c:GOLD,label:C.s>0?'CRH':'CRL'},{i1:k,p1:C.l[k],i2:j+4,p2:C.l[k],c:GOLD,label:C.s>0?'CRL':'CRH'})}
  }),
  ote:C=>both(C,(C,R)=>{
    for(const e of C.st().events){if(e.dir<0)continue;
      let li=e.pi,hi=e.pi;for(let k=e.pi;k<=e.bi;k++){if(C.l[k]<C.l[li])li=k}hi=li;for(let k=li;k<=e.bi;k++)if(C.h[k]>C.h[hi])hi=k;
      const lo=C.l[li];
      for(let j=e.bi+1;j<Math.min(C.n,e.bi+80);j++){
        const leg=C.h[hi]-lo,z1=C.h[hi]-.62*leg,z2=C.h[hi]-.79*leg;
        if(C.c[j]<lo)break;
        if(leg>3*C.a(j)&&C.l[j]<=z1&&C.c[j]>C.o[j]&&C.c[j]>lo+.1*leg){
          if(put(C,R,j,lo-.15*C.a(j),{tp:C.h[hi]+.27*leg,min:1})){R.zones.push({i1:hi,i2:j,top:z1,bot:z2,dir:1,label:'OTE 62–79%'});R.segs.push({i1:li,p1:lo,i2:hi,p2:C.h[hi],c:GREY,dash:[4,4]})}
          break}
        if(C.h[j]>C.h[hi])hi=j;
      }}
  }),
  unicorn:C=>both(C,(C,R)=>{
    const s=C.st(),G=gaps(C,1);
    for(const b of s.obs){if(b.dir>0||b.end==null)continue;
      const g=G.find(g=>Math.abs(g.i-1-b.end)<=2&&Math.min(b.top,g.top)>Math.max(b.bot,g.bot));if(!g)continue;
      const z={top:Math.min(b.top,g.top),bot:Math.max(b.bot,g.bot)},r=retest(C,z,Math.max(b.end,g.i)+1,b.end+60);
      if(r.j)put(C,R,r.j,Math.min(b.bot,C.l[r.j])-.2*C.a(r.j),{rr:2});
      zone(R,b,b.i,r,'Breaker');zone(R,g,g.i-1,r,'FVG')}
  }),
  choch:C=>both(C,(C,R)=>{
    for(const e of C.st().events){if(e.dir<0)continue;evSeg(R,e);if(e.type==='CHoCH')put(C,R,e.bi,Math.max(minOf(C.l,e.pi,e.bi)-.2*C.a(e.bi),C.c[e.bi]-4*C.a(e.bi)),{rr:2})}
  }),
  qm:C=>both(C,(C,R)=>{
    const seen=new Set();
    zigs(C,4,3,(z,at)=>{const [a,b,c,d]=z.slice(-4);if(!d||d.k<0||c.p>=a.p||d.p<=b.p||seen.has(c.i)||a.p-c.p<.6*C.a(at))return;
      for(let j=at+1;j<Math.min(C.n,at+60);j++){if(C.c[j]<c.p)break;
        if(C.l[j]<=a.p+.2*C.a(j)&&C.c[j]>C.o[j]){
          if(put(C,R,j,c.p-.2*C.a(j),{rr:2})){seen.add(c.i);R.poly.push({pts:[[a.i,a.p],[b.i,b.p],[c.i,c.p],[d.i,d.p],[j,C.l[j]]],d:1,lb:['Yelka','','Bosh','','QML']});R.segs.push({i1:a.i,p1:a.p,i2:j+3,p2:a.p,c:GOLD,dash:[4,3]})}
          break}}});
  }),

  /* --- sessions / intraday --- */
  orb:C=>{
    if(C.sec>1800)return na('15m');
    const fx=C.m.cat==='fx',z=fx?'ld':'ny',a0=fx?480:570,b0=a0+Math.max(15,C.sec/60),e0=fx?990:960;
    return both(C,(C,R)=>{
      for(const s of sess(C,z,a0,b0)){if(C.m.cat!=='crypto'&&(s.wd===0||s.wd===6))continue;
        let j=s.i2+1,e=j;while(e<C.n&&C.min(z,e)>=b0&&C.min(z,e)<e0)e++;
        if(C.s>0)R.zones.push({i1:s.i1,i2:e-1,top:s.hi,bot:s.lo,dir:0,label:'Ochilish diapazoni'});
        for(;j<e&&C.min(z,j)<e0-60;j++){if(C.c[j]<s.lo)break;
          if(C.c[j]>s.hi){put(C,R,j,C.c[j]-s.lo>3*C.a(j)?(s.hi+s.lo)/2:s.lo,{rr:2,end:C.t[j]+(e0-C.min(z,j))*60});break}}}
    });
  },
  london:C=>{
    if(C.sec>3600)return na('15m');
    return both(C,(C,R)=>{
      for(const s of sess(C,'ld',0,420)){if(C.m.cat!=='crypto'&&(s.wd===0||s.wd===6))continue;
        if(C.s>0)R.zones.push({i1:s.i1,i2:s.i2,top:s.hi,bot:s.lo,dir:0,label:'Osiyo diapazoni'});
        for(let j=s.i2+1;j<C.n&&C.min('ld',j)>=420&&C.min('ld',j)<660;j++){if(C.c[j]<s.lo)break;const a=C.a(j);
          if(C.c[j]>s.hi+.05*a){if(s.hi-s.lo>=a)put(C,R,j,C.c[j]-s.lo>3*a?(s.hi+s.lo)/2:s.lo,{rr:1.5,end:C.t[j]+(1200-C.min('ld',j))*60});break}}}
    });
  },
  vwapb:C=>{
    if(C.sec>3600)return na('15m');
    const R=out(),{v,k}=C.vw();line(R,v.map((x,i)=>k[i]?x:null),GOLD,2,'VWAP');
    return both(C,(C,R)=>{const {v,k}=C.vw();let last=-9;
      for(let i=12;i<C.n;i++){if(k[i]<10||i-last<8||C.l[i]>v[i]+.1*C.a(i)||C.c[i]<=v[i]||C.c[i]<=C.o[i]||v[i]<=v[i-6])continue;
        let q=0;for(let j=i-10;j<i;j++)if(C.c[j]>v[j])q++;if(q<8)continue;
        if(put(C,R,i,Math.min(C.l[i],v[i])-.6*C.a(i),{rr:2}))last=i}
    },R);
  },
  vwapr:C=>{
    if(C.sec>3600)return na('15m');
    const R=out(),{v,sd,k}=C.vw(),g=(x,i)=>k[i]>5?x:null;
    line(R,v.map(g),GOLD,1.5,'VWAP');line(R,v.map((x,i)=>g(x+2*sd[i],i)),BLUE,1,'+2σ');line(R,v.map((x,i)=>g(x-2*sd[i],i)),BLUE,1,'−2σ');
    return both(C,(C,R)=>{const {v,sd,k}=C.vw();
      for(let i=12;i<C.n;i++)if(k[i]>=10&&C.c[i-1]<v[i-1]-2*sd[i-1]&&C.c[i]>v[i]-2*sd[i])put(C,R,i,Math.min(C.l[i-1],C.l[i])-.5*C.a(i),{tp:v[i]});
    },R);
  },
  pdhl:C=>{
    if(C.sec>14400)return na('1h');
    return both(C,(C,R)=>{
      const dk=C.day();let i=0,p=null;
      while(i<C.n){let e=i;while(e<C.n&&dk[e]===dk[i])e++;
        const lo=minOf(C.l,i,e-1);
        if(p&&p.n>=3){
          R.segs.push({i1:i,p1:p.lo,i2:e-1,p2:p.lo,c:C.s>0?'#5ad9aa':'#f6858c',dash:[6,4],label:e===C.n||(C.n-e)*C.sec<4*86400?(C.s>0?'PDL':'PDH'):''});
          for(let j=i;j<e;j++){if(C.c[j]<p.lo)break;if(C.l[j]<p.lo){put(C,R,j,C.l[j]-.25*C.a(j),{rr:2});break}}
        }
        p={lo,n:e-i};i=e}
    });
  },

  /* --- trend --- */
  golden:C=>{const R=out(),f=C.sma(50),s=C.sma(200);line(R,f,GOLD,2,'SMA 50');line(R,s,BLUE,2,'SMA 200');
    for(let i=1;i<C.n;i++){const x=crossAt(f,s,i);if(x&&put(C,R,i,C.c[i]-x*3*C.a(i),{},x))mark(R,i,f[i],x>0?'Golden Cross':'Death Cross',x>0?-1:1,{d:x})}
    R.exit='opp';return fin(R)},
  emax:C=>{const R=out(),f=C.ema(9),s=C.ema(21);line(R,f,GOLD,1.8,'EMA 9');line(R,s,BLUE,1.8,'EMA 21');
    for(let i=1;i<C.n;i++){const x=crossAt(f,s,i);if(x)put(C,R,i,C.c[i]-x*2*C.a(i),{},x)}
    R.exit='opp';return fin(R)},
  ema3:C=>{const R=out();line(R,C.ema(20),GOLD,1.5,'EMA 20');line(R,C.ema(50),BLUE,1.5,'EMA 50');line(R,C.ema(200),'#e9ebf0',2,'EMA 200');
    return both(C,(C,R)=>{const a=C.ema(20),b=C.ema(50),e=C.ema(200);let last=-9;
      for(let i=201;i<C.n;i++)if(a[i]>b[i]&&b[i]>e[i]&&i-last>5&&minOf(C.l,i-2,i)<=a[i]&&C.c[i]>a[i]&&C.c[i]>C.o[i]&&C.c[i-1]<=a[i-1]+.3*C.a(i)&&minOf(C.l,i-3,i)>e[i])
        if(put(C,R,i,Math.min(b[i],minOf(C.l,i-3,i))-.4*C.a(i),{rr:2}))last=i},R)},
  st:C=>{const R=out(),x=supertrend(C.h,C.l,C.c,10,3);split(R,x.line,x.dir,'Supertrend');return flips(C,R,x.dir,i=>x.line[i])},
  turtle:C=>{const R=out(),{h,l,c,n}=C,N=C.atr(20),u=[],d=[],u2=[],d2=[];
    for(let i=0;i<n;i++){u.push(i<20?null:maxOf(h,i-20,i-1));d.push(i<20?null:minOf(l,i-20,i-1));u2.push(i<20?null:maxOf(h,i-10,i-1));d2.push(i<20?null:minOf(l,i-10,i-1))}
    line(R,u,UP,1.5,'20 kunlik yuqori');line(R,d,DN,1.5,'20 kunlik past');line(R,d2,'rgba(139,147,165,.7)',1,'10 chiqish',{dash:[3,3]});line(R,u2,'rgba(139,147,165,.7)',1,'',{dash:[3,3]});
    for(let i=22;i<n;i++){if(c[i]>u[i]&&c[i-1]<=u[i-1])put(C,R,i,c[i]-2*N[i],{});else if(c[i]<d[i]&&c[i-1]>=d[i-1])put(C,R,i,c[i]+2*N[i],{},-1)}
    R.trail={1:d2,'-1':u2};R.exit='opp';return fin(R)},
  ichi:C=>{const R=out(),{h,l,c,n}=C,mid=(p,i)=>i<p-1?null:(maxOf(h,i-p+1,i)+minOf(l,i-p+1,i))/2;
    const t=c.map((_,i)=>mid(9,i)),k=c.map((_,i)=>mid(26,i)),A=t.map((x,i)=>x==null||k[i]==null?null:(x+k[i])/2),B=c.map((_,i)=>mid(52,i));
    R.clouds.push({a:A,b:B,off:26,up:'rgba(31,194,139,.14)',dn:'rgba(239,79,89,.14)',cu:'rgba(31,194,139,.55)',cd:'rgba(239,79,89,.55)'});
    line(R,t,BLUE,1.4,'Tenkan 9');line(R,k,'#f0a35c',1.6,'Kijun 26');line(R,c,'rgba(177,140,255,.55)',1,'Chikou',{off:-26});
    const ol=new Array(n).fill(false),os=ol.slice();
    for(let i=79;i<n;i++){const hi=Math.max(A[i-26],B[i-26]),lo=Math.min(A[i-26],B[i-26]);if(B[i-26]==null)continue;
      const x=crossAt(t,k,i);ol[i]=c[i]<k[i]&&c[i-1]>=k[i-1];os[i]=c[i]>k[i]&&c[i-1]<=k[i-1];
      const now=x>0||(t[i]>k[i]&&c[i]>hi&&c[i-1]<=Math.max(A[i-27]||0,B[i-27]||0)),nd=x<0||(t[i]<k[i]&&c[i]<lo&&A[i-27]!=null&&B[i-27]!=null&&c[i-1]>=Math.min(A[i-27],B[i-27]));
      if(now&&c[i]>hi&&c[i]>c[i-26]&&t[i]>k[i])put(C,R,i,Math.min(k[i],minOf(l,i-3,i))-.4*C.a(i),{});
      else if(nd&&c[i]<lo&&c[i]<c[i-26]&&t[i]<k[i])put(C,R,i,Math.max(k[i],maxOf(h,i-3,i))+.4*C.a(i),{},-1)}
    R.out={1:ol,'-1':os};R.exit='opp';return fin(R)},
  psar:C=>{const R=out(),s=psar(C.h,C.l,.02,.2),dir=s.map((x,i)=>x==null?0:C.c[i]>x?1:-1);
    line(R,s,'#c9ced8',1.6,'SAR',{dots:true});return flips(C,R,dir,i=>s[i])},
  dmi:C=>{const R=out(),x=dmi(C.h,C.l,C.c,14);
    for(let i=2;i<C.n;i++){const q=crossAt(x.p,x.m,i);if(q&&x.a[i]>20)put(C,R,i,C.c[i]-q*2*C.a(i),{},q)}
    for(let i=2;i<C.n;i++){if(x.a[i]>25&&x.a[i-1]<=25&&x.a[i]>x.a[i-1]&&x.p[i]!==x.m[i]){const q=x.p[i]>x.m[i]?1:-1;if(!R.sig.some(s=>s.i<=i&&s.i>i-12&&s.dir===q))put(C,R,i,C.c[i]-q*2*C.a(i),{},q)}}
    line(R,C.ema(50),'rgba(233,235,240,.5)',1.2,'EMA 50');R.exit='opp';return fin(R)},
  macd:C=>{const R=out();line(R,C.ema(200),'#e9ebf0',2,'EMA 200');
    return both(C,(C,R)=>{const m=C.memo('macd',()=>macd(C.c)),e=C.ema(200);
      for(let i=202;i<C.n;i++)if(crossAt(m.line,m.sig,i)>0&&m.line[i]<0&&C.c[i]>e[i])put(C,R,i,minOf(C.l,i-10,i)-.3*C.a(i),{rr:1.5})},R)},
  alli:C=>{const smma=(p,n)=>{const r=new Array(p.length).fill(null);let s=0;for(let i=0;i<p.length;i++){if(i<n){s+=p[i];if(i===n-1)r[i]=s/n}else r[i]=(r[i-1]*(n-1)+p[i])/n}return r};
    const L=C=>C.memo('alli',()=>{const p=C.h.map((x,i)=>(x+C.l[i])/2),sh=(v,k)=>v.map((_,i)=>i>=k?v[i-k]:null);return[sh(smma(p,13),8),sh(smma(p,8),5),sh(smma(p,5),3)]});
    const R=out(),[j,t,l]=L(C);line(R,j,BLUE,1.6,'Jagʻ 13');line(R,t,DN,1.6,'Tish 8');line(R,l,UP,1.6,'Lab 5');
    return both(C,(C,R)=>{const [j,t,l]=L(C),F=C.pv(2,2).ph,o=new Array(C.n).fill(false);let k=-1,used=-1;
      for(let i=25;i<C.n;i++){while(k+1<F.length&&F[k+1].at<=i)k++;
        o[i]=C.c[i]<t[i]&&C.c[i-1]>=t[i-1];
        const f=F[k];if(!f||f.i===used||f.p<=t[f.i]||!(l[i]>t[i]&&t[i]>j[i]))continue;
        if(C.c[i]>f.p&&C.c[i-1]<=f.p){if(put(C,R,i,Math.min(j[i],minOf(C.l,i-2,i))-.2*C.a(i),{})){used=f.i;R.segs.push({i1:f.i,p1:f.p,i2:i,p2:f.p,d:1,dash:[3,3],label:'Fraktal'})}}}
      R.out={1:o}},Object.assign(R,{exit:'opp'}))},
  utbot:C=>{const R=out(),a=C.atr(10),c=C.c,s=new Array(C.n).fill(null),dir=new Array(C.n).fill(0);
    for(let i=1;i<C.n;i++){if(a[i]==null)continue;const k=2*a[i],p=s[i-1];
      s[i]=p==null?c[i]-k:c[i]>p&&c[i-1]>p?Math.max(p,c[i]-k):c[i]<p&&c[i-1]<p?Math.min(p,c[i]+k):c[i]>p?c[i]-k:c[i]+k;dir[i]=c[i]>s[i]?1:-1}
    split(R,s,dir,'UT Bot stop');return flips(C,R,dir,i=>s[i])},
  chand:C=>{const R=out(),a=C.atr(22),{h,l,c,n}=C,s=new Array(n).fill(null),dir=new Array(n).fill(0);let L=null,S=null,d=1;
    for(let i=22;i<n;i++){let x=maxOf(h,i-21,i)-3*a[i],y=minOf(l,i-21,i)+3*a[i];
      if(L!=null&&c[i-1]>L)x=Math.max(x,L);if(S!=null&&c[i-1]<S)y=Math.min(y,S);
      if(S!=null&&c[i]>S)d=1;else if(L!=null&&c[i]<L)d=-1;L=x;S=y;dir[i]=d;s[i]=d>0?x:y}
    split(R,s,dir,'Chandelier');return flips(C,R,dir,i=>s[i])},
  ha:C=>{const R=out();line(R,C.ema(50),BLUE,1.6,'EMA 50');
    return both(C,(C,R)=>{const H=heikin(C.d),e=C.ema(50),o=new Array(C.n).fill(false);
      for(let i=52;i<C.n;i++){const u=H[i].c>H[i].o,p=H[i-1].c>H[i-1].o,q=H[i-2].c>H[i-2].o;
        o[i]=!u&&p;
        if(u&&p&&!q&&C.c[i]>e[i]&&H[i].o-H[i].l<.1*(H[i].h-H[i].l))put(C,R,i,minOf(C.l,i-3,i)-.5*C.a(i),{})}
      R.out={1:o}},Object.assign(R,{exit:'opp'}))},
  triple:C=>{const R=out();line(R,C.ema(52),BLUE,2,'Katta TF trend');
    return both(C,(C,R)=>{
      const S=C.sec*4,idx=new Array(C.n),hc=[];let key=null;
      for(let i=0;i<C.n;i++){const k=Math.floor(C.t[i]/S);if(k!==key){key=k;hc.push(C.c[i])}else hc[hc.length-1]=C.c[i];idx[i]=hc.length-1}
      const e=ema(hc,13),m=macd(hc),st=stoch(C.h,C.l,C.c,5,3,3).k;
      for(let i=60;i<C.n;i++){const q=idx[i]-1;if(q<1||e[q-1]==null||m.hist[q-1]==null)continue; /* only finished higher-timeframe bars */
        if(e[q]>e[q-1]&&m.hist[q]>m.hist[q-1]&&minOf(st.map?st:st,i-3,i-1)<30&&C.c[i]>C.h[i-1]&&C.c[i-1]<=C.h[i-2])put(C,R,i,minOf(C.l,i-4,i)-.3*C.a(i),{rr:2})}},R)},

  /* --- oscillators / mean reversion --- */
  rsi:C=>both(C,(C,R)=>{const r=C.rsi(14);for(let i=15;i<C.n;i++)if(r[i-1]<30&&r[i]>=30&&put(C,R,i,minOf(C.l,i-5,i)-.5*C.a(i),{rr:1.5}))mark(R,i,C.l[i],'RSI '+(C.s>0?30:70))}),
  rsidiv:C=>both(C,(C,R)=>{const r=C.rsi(14),P=C.pv(5,3).pl;
    for(let k=1;k<P.length;k++){const b=P[k],j=b.at;for(let q=k-1;q>=0&&q>=k-3;q--){const a=P[q];if(b.i-a.i>60||r[a.i]==null)break;if(b.i-a.i<6)continue;
      if(b.p<a.p&&r[b.i]>r[a.i]+3&&r[a.i]<40&&minOf(C.l,a.i+1,b.i-1)>=b.p){if(put(C,R,j,minOf(C.l,b.i,j)-.3*C.a(j),{rr:2}))R.segs.push({i1:a.i,p1:a.p,i2:b.i,p2:b.p,d:1,w:2,label:'Divergensiya'});break}}}}),
  rsi2:C=>{const R=out();line(R,C.sma(200),'#e9ebf0',2,'SMA 200');line(R,C.sma(5),GOLD,1.2,'SMA 5');
    return both(C,(C,R)=>{const r=C.rsi(2),s=C.sma(200),f=C.sma(5),o=new Array(C.n).fill(false);
      for(let i=200;i<C.n;i++){o[i]=C.c[i]>f[i];if(C.c[i]>s[i]&&r[i]<10&&r[i-1]>=10)put(C,R,i,C.c[i]-3*C.a(i),{})}
      R.out={1:o}},R)},
  bbr:C=>{const R=out(),b=bands(C.c,20,2);line(R,b.up,BLUE,1.4,'BB yuqori');line(R,b.m,'rgba(77,141,255,.6)',1.2,'BB oʻrta',{dash:[4,3]});line(R,b.lo,BLUE,1.4,'BB past');R.clouds.push({a:b.up,b:b.lo,up:'rgba(77,141,255,.05)',dn:'rgba(77,141,255,.05)'});
    return both(C,(C,R)=>{const b=bands(C.c,20,2),x=C.memo('adx',()=>adx(C.h,C.l,C.c,14));
      for(let i=30;i<C.n;i++)if(C.c[i-1]<b.lo[i-1]&&C.c[i]>b.lo[i]&&x[i]<35)put(C,R,i,minOf(C.l,i-2,i)-.5*C.a(i),{tp:b.m[i],min:.7})},R)},
  squeeze:C=>{const R=out(),{h,l,c,n}=C,b=bands(c,20,2),m=C.ema(20),a=C.atr(20),on=c.map((_,i)=>b.up[i]!=null&&a[i]!=null&&b.up[i]<m[i]+1.5*a[i]&&b.lo[i]>m[i]-1.5*a[i]);
    line(R,b.up,'rgba(77,141,255,.8)',1.2,'BB');line(R,b.lo,'rgba(77,141,255,.8)',1.2,'');
    const y=c.map((x,i)=>i<20?null:x-((maxOf(h,i-19,i)+minOf(l,i-19,i))/2+b.m[i])/2);
    const lin=i=>{let sx=0,sy=0,sxy=0,sxx=0;for(let k=0;k<20;k++){const v=y[i-19+k];if(v==null)return null;sx+=k;sy+=v;sxy+=k*v;sxx+=k*k}const q=(20*sxy-sx*sy)/(20*sxx-sx*sx);return(sy-q*sx)/20+q*19};
    let s=-1;
    for(let i=41;i<n;i++){if(on[i]){if(s<0)s=i;if(i<n-1)continue}
      if(s<0)continue;const e=on[i]?null:i-1,len=i-s,hi=maxOf(h,s,i-1),lo=minOf(l,s,i-1);
      if(len>=6){R.zones.push({i1:s,i2:e,top:hi,bot:lo,dir:0,label:'Siqilish'});
        if(e!=null){const q=lin(i),d=q>0?1:-1;if(q!=null)put(C,R,i,d>0?Math.max(lo,c[i]-2.5*C.a(i)):Math.min(hi,c[i]+2.5*C.a(i)),{rr:2},d)}}
      s=-1}
    return fin(R)},
  stoch:C=>{const R=out();line(R,C.ema(200),'#e9ebf0',2,'EMA 200');
    return both(C,(C,R)=>{const x=stoch(C.h,C.l,C.c,14,3,3),e=C.ema(200);
      for(let i=201;i<C.n;i++)if(crossAt(x.k,x.d,i)>0&&x.k[i-1]<20&&C.c[i]>e[i])put(C,R,i,minOf(C.l,i-6,i)-.4*C.a(i),{rr:1.5})},R)},
  wt:C=>both(C,(C,R)=>{const p=C.h.map((x,i)=>(x+C.l[i]+C.c[i])/3),e=ema(p,10),d=ema(p.map((x,i)=>e[i]==null?null:Math.abs(x-e[i])),10),ci=p.map((x,i)=>d[i]?(x-e[i])/(.015*d[i]):null),w1=ema(ci,21),w2=sma(w1,4);
    for(let i=45;i<C.n;i++)if(crossAt(w1,w2,i)>0&&w1[i]<-53&&put(C,R,i,minOf(C.l,i-5,i)-.4*C.a(i),{rr:2}))mark(R,i,C.l[i],'WT '+(C.s>0?w1[i]:-w1[i]).toFixed(0))}),

  /* --- price action --- */
  sr:C=>both(C,(C,R)=>{
    for(const q of C.pv(10,5).ph){let b=q.at+1;const e=Math.min(C.n,q.i+250);while(b<e&&C.c[b]<=q.p+.1*C.a(b))b++;
      if(b>=e){if(e===C.n)R.segs.push({i1:q.i,p1:q.p,i2:null,p2:q.p,c:'rgba(233,235,240,.45)',dash:[2,4],label:C.s>0?'Qarshilik':'Qoʻllab-quvvatlash'});continue}
      for(let j=b+1;j<Math.min(C.n,b+30);j++){const a=C.a(j);if(C.c[j]<q.p-.5*a)break;
        if(C.l[j]<=q.p+.25*a&&C.c[j]>q.p&&C.c[j]>C.o[j]){if(put(C,R,j,Math.min(q.p,C.l[j])-.6*a,{rr:2}))R.segs.push({i1:q.i,p1:q.p,i2:j,p2:q.p,d:1,w:1.6,label:'Yorish + retest'});break}}}
  }),
  msnr:C=>both(C,(C,R)=>{ /* levels come from closes (line chart), first touch by a wick */
    for(const q of C.memo('pc',()=>pivLR(C.c,C.c,5,3)).pl){
      let up=q.at+1;const e=Math.min(C.n,q.i+250);while(up<e&&C.c[up]<q.p+1.5*C.a(up)){if(C.c[up]<q.p)break;up++}
      if(up>=e||C.c[up]<q.p)continue;
      let j=up+1;while(j<e&&C.l[j]>q.p+.05*C.a(j))j++;
      if(j>=e){if(e===C.n)R.segs.push({i1:q.i,p1:q.p,i2:null,p2:q.p,d:1,dash:[2,4],label:C.s>0?'V daraja':'A daraja'});continue}
      if(C.c[j]>q.p&&put(C,R,j,Math.min(C.l[j],q.p)-.5*C.a(j),{rr:2}))R.segs.push({i1:q.i,p1:q.p,i2:j,p2:q.p,d:1,label:C.s>0?'V daraja':'A daraja'})}
  }),
  sd:C=>both(C,(C,R)=>{const {o,h,l,c,n}=C;let last=-9;
    for(let i=4;i<n;i++){const a=C.a(i-1);if(c[i]-o[i]<1.4*a||i-last<3)continue;
      let b=i-1,k=0;while(k<3&&b>1&&h[b]-l[b]<.95*a&&Math.abs(c[b]-o[b])<=.55*(h[b]-l[b])){b--;k++}if(!k)continue;
      const z={top:maxOf(h,b+1,i-1),bot:Math.min(minOf(l,b+1,i-1),l[i])};if(z.top-z.bot>2*a||c[i]<z.top+.8*a)continue;last=i;
      const r=retest(C,z,i+2,i+220);if(r.j)put(C,R,r.j,Math.min(z.bot,l[r.j])-.25*C.a(r.j),{rr:2.5});
      zone(R,z,b+1,r,C.s>0?'Talab (Demand)':'Taklif (Supply)')}
  }),
  pin:C=>{const R=out();line(R,C.ema(21),GOLD,1.4,'EMA 21');line(R,C.ema(50),BLUE,1.4,'EMA 50');
    return both(C,(C,R)=>{const {o,h,l,c,n}=C,e=C.ema(21),f=C.ema(50);
      for(let i=60;i<n;i++){const g=h[i]-l[i],a=C.a(i);if(g<.8*a)continue;const lw=Math.min(o[i],c[i])-l[i];
        if(lw<.62*g||c[i]<l[i]+.66*g||e[i]<f[i]||c[i]<f[i])continue;
        if(l[i]>e[i]+.1*a&&l[i]>minOf(l,i-10,i-1))continue;
        if(put(C,R,i,l[i]-.15*a,{rr:2}))mark(R,i,l[i],'Pin bar')}},R)},
  engulf:C=>{const R=out();line(R,C.ema(200),'#e9ebf0',2,'EMA 200');
    return both(C,(C,R)=>{const {o,c,l,n}=C,e=C.ema(200);
      for(let i=201;i<n;i++){const b=c[i]-o[i],p=o[i-1]-c[i-1];if(p<=0||b<=p||c[i]<o[i-1]||o[i]>c[i-1]+.05*C.a(i)||b<.6*C.a(i)||c[i]<e[i]||c[i-1]>=c[i-4])continue;
        if(put(C,R,i,minOf(l,i-1,i)-.2*C.a(i),{rr:2}))mark(R,i,minOf(l,i-1,i),'Engulfing')}},R)},
  inside:C=>both(C,(C,R)=>{const {h,l,c,n}=C,f=C.ema(50);let m=-1;
    for(let i=52;i<n;i++){
      if(m>=0){if(c[i]>h[m]){if(c[i]>f[i]&&i-m>1&&put(C,R,i,c[i]-l[m]>3*C.a(i)?(h[m]+l[m])/2:l[m],{rr:2}))R.zones.push({i1:m,i2:i,top:h[m],bot:l[m],dir:1,label:'Ona sham'});m=-1}
        else if(c[i]<l[m]||i-m>8)m=-1}
      if(m<0&&h[i-1]-l[i-1]>.9*C.a(i)&&h[i]<=h[i-1]&&l[i]>=l[i-1])m=i-1}
  }),
  nison:C=>both(C,(C,R)=>{const {o,h,l,c,n}=C,u=C.s>0;
    for(let i=6;i<n;i++){const a=C.a(i),B=k=>c[k]-o[k],G=k=>h[k]-l[k];let nm='',q=2,strong=false;
      const fall=c[i-1]<c[i-5]-.8*a||c[i-2]<c[i-6]-.8*a;
      if(fall&&B(i-2)<-.6*a&&Math.abs(B(i-1))<.4*Math.abs(B(i-2))&&B(i)>.4*a&&c[i]>(o[i-2]+c[i-2])/2){nm=u?'Tong yulduzi':'Oqshom yulduzi';strong=true}
      else if(fall&&B(i-1)<-.6*a&&o[i]<=c[i-1]+.1*a&&c[i]>(o[i-1]+c[i-1])/2&&c[i]<o[i-1]&&B(i)>.4*a){nm=u?'Piercing':'Qora bulut';q=1;strong=true}
      else if(B(i)>.5*a&&B(i-1)>.5*a&&B(i-2)>.5*a&&c[i]>c[i-1]&&c[i-1]>c[i-2]&&c[i-3]<c[i-6]){nm=u?'3 oq askar':'3 qora qargʻa';strong=true}
      else if(fall&&G(i)>.7*a&&Math.min(o[i],c[i])-l[i]>=2*Math.abs(B(i))&&Math.min(o[i],c[i])-l[i]>.6*G(i)&&l[i]<=minOf(l,i-6,i-1)){nm=u?'Bolgʻa':'Otilgan yulduz';q=0;strong=true}
      else if(fall&&B(i-1)<-.7*a&&B(i)>0&&o[i]>c[i-1]&&c[i]<o[i-1]&&B(i)<.4*-B(i-1))nm='Harami';
      if(!nm)continue;
      if(strong){if(put(C,R,i,minOf(l,i-q,i)-.2*a,{rr:2}))mark(R,i,minOf(l,i-q,i),nm)}else if(i>n-400)mark(R,i,l[i],nm,-1,{soft:true})}
  }),

  /* --- chart patterns --- */
  tline:C=>both(C,(C,R)=>{const P=C.pv(7,4).ph,at={};for(const p of P)at[p.at]=p;let a=null,b=null,done=false;
    for(let j=12;j<C.n;j++){
      if(at[j]){a=b;b=at[j];done=false}
      if(!a||!b||done||b.p>=a.p||b.i-a.i<8||b.i-a.i>120)continue;
      const k=(b.p-a.p)/(b.i-a.i),y=b.p+k*(j-b.i);
      if(j-b.i>70){done=true;continue}
      if(C.c[j]>y+.05*C.a(j)){done=true;
        if(put(C,R,j,Math.max(minOf(C.l,b.i,j)-.2*C.a(j),C.c[j]-3.2*C.a(j)),{rr:2}))R.segs.push({i1:a.i,p1:a.p,i2:j,p2:y,d:1,w:2,label:'Trend chizigʻi'})}
      else if(j===C.n-1)R.segs.push({i1:a.i,p1:a.p,i2:j+12,p2:b.p+k*(j+12-b.i),c:'#e9ebf0',w:1.6,dash:[6,4],label:'Trend chizigʻi'})}
  }),
  tri:C=>both(C,(C,R)=>{const p=C.pv(4,3),H={},L={};for(const x of p.ph)H[x.at]=x;for(const x of p.pl)L[x.at]=x;let h1,h2,l1,l2,done=false;
    const name=(sh,sl,a)=>{const f=.02*a,u=C.s;if(Math.abs(sh)<f&&sl>f)return u>0?'Koʻtariluvchi uchburchak':'Tushuvchi uchburchak';if(Math.abs(sl)<f&&sh<-f)return u>0?'Tushuvchi uchburchak':'Koʻtariluvchi uchburchak';
      if(sh>0&&sl>0)return u>0?'Koʻtariluvchi klin':'Tushuvchi klin';if(sh<0&&sl<0)return u>0?'Tushuvchi klin':'Koʻtariluvchi klin';return'Simmetrik uchburchak'};
    for(let j=12;j<C.n;j++){
      if(H[j]){h1=h2;h2=H[j];done=false}if(L[j]){l1=l2;l2=L[j];done=false}
      if(!h1||!l1||done)continue;
      const sh=(h2.p-h1.p)/(h2.i-h1.i),sl=(l2.p-l1.p)/(l2.i-l1.i),i0=Math.min(h1.i,l1.i),a=C.a(j);
      if(sl<=sh||j-i0<12||j-i0>110||Math.max(h1.i,l1.i)>Math.min(h2.i,l2.i))continue;
      const T=i=>h2.p+sh*(i-h2.i),B=i=>l2.p+sl*(i-l2.i),w0=T(i0)-B(i0);
      if(w0<2.2*a||T(j)-B(j)<.15*w0)continue;
      let clean=true;for(let q=Math.max(h2.i,l2.i)+1;q<j;q++)if(C.c[q]>T(q)||C.c[q]<B(q)){clean=false;break}
      if(!clean){done=true;continue}
      const br=C.c[j]>T(j)+.05*a,nm=name(sh,sl,a);
      if(br){done=true;if(put(C,R,j,Math.max((T(j)+B(j))/2-.3*a,C.c[j]-3*a),{tp:C.c[j]+.75*w0,min:1}))R.segs.push({i1:h1.i,p1:h1.p,i2:j,p2:T(j),d:1,w:2,label:nm},{i1:l1.i,p1:l1.p,i2:j,p2:B(j),d:1,w:2})}
      else if(j===C.n-1&&C.s>0&&C.c[j]>B(j))R.segs.push({i1:h1.i,p1:h1.p,i2:j+8,p2:T(j+8),c:GOLD,w:1.8,label:nm},{i1:l1.i,p1:l1.p,i2:j+8,p2:B(j+8),c:GOLD,w:1.8})}
  }),
  dtb:C=>both(C,(C,R)=>{const P=C.pv(5,3).pl,used=new Set();
    for(let k=1;k<P.length;k++)for(let q=k-1;q>=0&&q>=k-3;q--){const a=P[q],b=P[k],x=C.a(b.at);if(b.i-a.i>100)break;if(used.has(a.i)||b.i-a.i<8||Math.abs(a.p-b.p)>.5*x||minOf(C.l,a.i+1,b.i-1)<Math.min(a.p,b.p))continue;
      let ni=a.i;for(let i=a.i;i<=b.i;i++)if(C.h[i]>C.h[ni])ni=i;const nk=C.h[ni],lo=Math.min(a.p,b.p),H=nk-lo;if(H<1.8*x)continue;
      let j=b.i+1;const e=Math.min(C.n,b.i+45);while(j<e&&C.c[j]<=nk&&C.c[j]>=lo-.2*x)j++;
      if(j>=e){if(e===C.n)R.poly.push({pts:[[a.i,a.p],[ni,nk],[b.i,b.p],[C.n-1,C.c[C.n-1]]],c:GOLD,lb:[C.s>0?'1-tub':'1-choʻqqi','',C.s>0?'2-tub':'2-choʻqqi','']},),R.segs.push({i1:ni,p1:nk,i2:null,p2:nk,c:GOLD,dash:[5,4],label:'Boʻyin chizigʻi'});break}
      if(C.c[j]<=nk||j<b.at)break;used.add(a.i);
      if(put(C,R,j,nk-.5*H,{tp:nk+H,min:1})){R.poly.push({pts:[[a.i,a.p],[ni,nk],[b.i,b.p],[j,C.c[j]]],d:1,lb:[C.s>0?'1-tub':'1-choʻqqi','',C.s>0?'2-tub':'2-choʻqqi','']});R.segs.push({i1:ni,p1:nk,i2:j+2,p2:nk,d:1,dash:[5,4],label:'Boʻyin chizigʻi'})}break}
  }),
  hns:C=>both(C,(C,R)=>{const P=C.pv(4,3).pl;
    for(let k=2;k<P.length;k++){const a=P[k-2],b=P[k-1],c=P[k],x=C.a(c.at);
      if(c.i-a.i>120||b.p>Math.min(a.p,c.p)-.7*x||Math.abs(a.p-c.p)>1.3*x)continue;const r=(c.i-b.i)/(b.i-a.i);if(r<.35||r>2.9)continue;
      let t1=a.i,t2=b.i;for(let i=a.i;i<=b.i;i++)if(C.h[i]>C.h[t1])t1=i;for(let i=b.i;i<=c.i;i++)if(C.h[i]>C.h[t2])t2=i;
      const s=(C.h[t2]-C.h[t1])/(t2-t1),N=i=>C.h[t2]+s*(i-t2),H=N(b.i)-b.p;if(H<2*x||Math.abs(s)*(t2-t1)>.6*H)continue;
      let j=c.i+1;const e=Math.min(C.n,c.i+40);while(j<e&&C.c[j]<=N(j)&&C.c[j]>=c.p-.3*x)j++;
      if(j>=e||j<c.at||C.c[j]<=N(j))continue;
      if(put(C,R,j,Math.max(c.p-.2*x,C.c[j]-3.5*x),{tp:N(j)+H,min:.9})){R.poly.push({pts:[[a.i,a.p],[t1,C.h[t1]],[b.i,b.p],[t2,C.h[t2]],[c.i,c.p],[j,C.c[j]]],d:1,lb:['Yelka','','Bosh','','Yelka','']});R.segs.push({i1:t1,p1:C.h[t1],i2:j+2,p2:N(j+2),d:1,dash:[5,4],label:'Boʻyin chizigʻi'})}}
  }),
  flag:C=>both(C,(C,R)=>{const {h,l,c,n}=C;let used=-1;
    for(let j=16;j<n;j++){let k=j-1;for(let q=j-1;q>=j-20&&q>9;q--)if(h[q]>h[k])k=q;if(j-k<4||k<=used)continue;
      let b=k;for(let q=k;q>=k-9&&q>=0;q--)if(l[q]<l[b])b=q;const pole=h[k]-l[b],a=C.a(Math.max(b,14));if(pole<3.5*a||b===k)continue;
      const lo=minOf(l,k+1,j-1),top=maxOf(h,k+1,j-1);if(lo<h[k]-.5*pole||c[j]<=top||c[j-1]>top)continue;used=k;
      if(put(C,R,j,Math.max(lo-.15*C.a(j),c[j]-3*C.a(j)),{tp:c[j]+.8*pole,min:1.2})){const e=j;R.segs.push({i1:b,p1:l[b],i2:k,p2:h[k],d:1,w:2.4,label:'Flagshtok'});R.zones.push({i1:k,i2:e,top:Math.max(top,h[k]),bot:lo,dir:1,label:C.s>0?'Buqa bayrogʻi':'Ayiq bayrogʻi'})}}
  }),
  fib:C=>both(C,(C,R)=>{let live=null;
    zigs(C,10,5,(z,at)=>{const b=z[z.length-1],a=z[z.length-2];if(!a||b.k<0)return;const leg=b.p-a.p;if(leg<5*C.a(at))return;
      const F=x=>b.p-x*leg,Z={top:F(.618),bot:F(.66)};live={a,b,F,Z,j:null};
      for(let j=b.i+1;j<Math.min(C.n,b.i+120);j++){if(C.h[j]>b.p||C.c[j]<F(.786)){live=null;break}
        if(C.l[j]<=Z.top&&C.c[j]>C.o[j]&&C.c[j]>F(.7)){if(j<at)continue;
          if(put(C,R,j,F(.786)-.3*C.a(j),{tp:F(.0),min:1})){live.j=j;R.segs.push({i1:a.i,p1:a.p,i2:b.i,p2:b.p,c:GREY,dash:[4,4]});R.zones.push({i1:b.i,i2:j+3,top:Z.top,bot:Z.bot,dir:1,label:'Golden Pocket 0.618–0.65'})}break}}
    });
    if(live&&C.n-live.b.i<120)for(const x of [0,.236,.382,.5,.618,.786,1])R.segs.push({i1:live.a.i,p1:live.F(x),i2:null,p2:live.F(x),c:x===.618?GOLD:'rgba(139,147,165,.6)',w:x===.618?2:1,label:String(x)});
  }),
  harm:C=>both(C,(C,R)=>{const seen=new Set(),nr=(x,a,b,t)=>x>=a-t&&x<=b+t;
    for(const [L,Q] of [[3,2],[6,3],[11,5]])zigs(C,L,Q,(z,at)=>{const [X,A,B,G,D]=z.slice(-5);if(!D||D.k>0||seen.has(D.i))return;
      const xa=A.p-X.p,ab=A.p-B.p,bc=G.p-B.p,cd=G.p-D.p,ad=A.p-D.p;if(!(xa>2*C.a(at)&&ab>0&&bc>0&&cd>0&&G.p<A.p+.03*xa))return;
      const b=ab/xa,c=bc/ab,d=ad/xa;if(!nr(c,.382,.886,.08))return;
      const nm=nr(b,.618,.618,.08)&&nr(d,.786,.786,.08)?'Gartley':nr(b,.382,.5,.06)&&nr(d,.886,.886,.07)?'Bat':nr(b,.786,.786,.08)&&nr(d,1.27,1.5,.1)?'Butterfly':nr(b,.382,.618,.06)&&nr(d,1.618,1.618,.18)?'Crab':'';
      if(!nm)return;seen.add(D.i);
      if(put(C,R,at,D.p-.6*C.a(at),{tp:D.p+.618*ad,min:.9}))R.poly.push({pts:[[X.i,X.p],[A.i,A.p],[B.i,B.p],[G.i,G.p],[D.i,D.p]],d:1,fill:[[0,1,2],[2,3,4]],lb:['X','A','B','C','D '+nm]})});
  }),

  /* --- classic theories --- */
  ell:C=>both(C,(C,R)=>{const seen=new Set();let live=null;
    zigs(C,6,4,(z,at)=>{const s=z.slice(-5),P=s[s.length-1],a=C.a(at);
      if(P.k<0&&s.length>=3){const [p0,p1,p2]=s.slice(-3),w=p1.p-p0.p,r=(p1.p-p2.p)/w;
        if(p0.k<0&&w>3*a&&r>.38&&r<.8&&!seen.has('3'+p2.i)){
          let j=at;const e=Math.min(C.n,p2.i+50);while(j<e&&C.c[j]<=p1.p&&C.c[j]>p2.p)j++;
          if(j<e&&C.c[j]>p1.p){seen.add('3'+p2.i);if(put(C,R,j,p2.p+.1*w,{tp:p2.p+1.618*w,min:1}))R.poly.push({pts:[[p0.i,p0.p],[p1.i,p1.p],[p2.i,p2.p],[j,C.c[j]]],d:1,lb:['0','1','2','3-toʻlqin']})}
          else if(j>=e&&e===C.n)live={pts:[[p0.i,p0.p],[p1.i,p1.p],[p2.i,p2.p]],c:GOLD,lb:['0','1','2']}}}
      if(P.k<0&&s.length===5){const [p0,p1,p2,p3,p4]=s,w1=p1.p-p0.p,w3=p3.p-p2.p,r4=(p3.p-p4.p)/w3;
        if(p2.p>p0.p&&p3.p>p1.p&&p4.p>p1.p&&w3>=w1&&r4>.2&&r4<.62&&w1>1.5*a&&!seen.has('5'+p4.i)){seen.add('5'+p4.i);
          if(put(C,R,at,Math.max(p1.p-.1*a,p4.p-.6*a),{tp:p4.p+Math.max(w1,.5*(p3.p-p0.p)),min:1}))R.poly.push({pts:[[p0.i,p0.p],[p1.i,p1.p],[p2.i,p2.p],[p3.i,p3.p],[p4.i,p4.p]],d:1,lb:['0','1','2','3','4 → 5']})}}
    });
    if(live)R.poly.push(live);
  }),
  wyck:C=>both(C,(C,R)=>{const W=45,p=C.pv(3,3);let last=-99,k1=0;
    for(let j=W+16;j<C.n;j++){if(j-last<20)continue;
      const e=j-3,s=j-W;while(k1<p.pl.length&&p.pl[k1].i<s)k1++;
      const hi=maxOf(C.h,s,e),lo=minOf(C.l,s,e),H=hi-lo,a=C.a(j);if(H<2.5*a||H>7.5*a||minOf(C.l,e+1,j)>=lo-.05*a||C.c[j]<=lo+.05*H||C.c[j-1]>lo+.35*H)continue;
      let tl=0,th=0;for(let q=k1;q<p.pl.length&&p.pl[q].i<=e;q++)if(p.pl[q].p<lo+.18*H)tl++;for(const x of p.ph)if(x.i>=s&&x.i<=e&&x.p>hi-.18*H)th++;
      if(tl<2||th<2)continue;const sp=minOf(C.l,e+1,j);
      if(put(C,R,j,sp-.25*a,{tp:hi-.05*H,min:1.2})){last=j;R.zones.push({i1:s,i2:j,top:hi,bot:lo,dir:0,label:'Savdo diapazoni'});mark(R,j,sp,C.s>0?'Spring':'Upthrust')}}
  }),
  vp:C=>{
    const per=C.sec<=3600?C.day():C.t.map(t=>Math.floor((t/86400+3)/(C.sec<=14400?7:28)));
    const mk=(a,b)=>{const hi=maxOf(C.h,a,b),lo=minOf(C.l,a,b),N=40,w=(hi-lo)/N||1,v=new Array(N).fill(0);
      for(let i=a;i<=b;i++){const x=clamp(Math.floor((C.l[i]-lo)/w),0,N-1),y=clamp(Math.floor((C.h[i]-lo)/w),0,N-1),q=(C.v[i]||1)/(y-x+1);for(let k=x;k<=y;k++)v[k]+=q}
      let m=0;for(let k=1;k<N;k++)if(v[k]>v[m])m=k;const tot=v.reduce((s,x)=>s+x,0);let u=m,d=m,s=v[m];
      while(s<.7*tot&&(u<N-1||d>0)){const x=u<N-1?v[u+1]:-1,y=d>0?v[d-1]:-1;if(x>=y)s+=v[++u];else s+=v[--d]}
      return{a,b,lo,w,v,m,poc:lo+(m+.5)*w,vah:lo+(u+1)*w,val:lo+d*w}};
    const R=out(),P=[];let i=0;while(i<C.n){let e=i;while(e<C.n&&per[e]===per[i])e++;P.push(mk(i,e-1));i=e}
    for(const x of P.slice(-6)){R.prof.push(x);R.segs.push({i1:x.a,p1:x.poc,i2:x.b,p2:x.poc,c:GOLD,w:2,label:'POC'},{i1:x.a,p1:x.vah,i2:x.b,p2:x.vah,c:'rgba(233,235,240,.5)',dash:[4,3],label:'VAH'},{i1:x.a,p1:x.val,i2:x.b,p2:x.val,c:'rgba(233,235,240,.5)',dash:[4,3],label:'VAL'})}
    for(let k=1;k<P.length;k++){const y=P[k-1],x=P[k],o=C.o[x.a],dir=o<y.val?1:o>y.vah?-1:0;if(!dir||y.vah-y.val<2*C.a(x.a))continue;
      for(let j=x.a+1;j<=x.b;j++)if(C.c[j]>y.val&&C.c[j]<y.vah&&C.c[j-1]>y.val&&C.c[j-1]<y.vah){const e=dir>0?y.val:y.vah;put(C,R,j,dir>0?Math.min(e,minOf(C.l,j-2,j))-.5*C.a(j):Math.max(e,maxOf(C.h,j-2,j))+.5*C.a(j),{tp:dir>0?y.vah:y.val,min:1},dir);break}}
    return fin(R)},
  pivotp:C=>{
    const per=C.sec<=3600?C.day():C.t.map(t=>{if(C.sec<=14400)return Math.floor((t/86400+3)/7);const d=new Date(t*1000);return d.getUTCFullYear()*12+d.getUTCMonth()});
    const R=out(),P=[];let i=0;while(i<C.n){let e=i;while(e<C.n&&per[e]===per[i])e++;P.push({a:i,b:e-1,h:maxOf(C.h,i,e-1),l:minOf(C.l,i,e-1),c:C.c[e-1]});i=e}
    for(let k=1;k<P.length;k++){const y=P[k-1],x=P[k];if(y.b-y.a<4)continue;const p=(y.h+y.l+y.c)/3,r1=2*p-y.l,s1=2*p-y.h,r2=p+y.h-y.l,s2=p-y.h+y.l,near=k>P.length-7;
      if(near)for(const [v,t,c] of [[p,'P',GOLD],[r1,'R1',DN],[r2,'R2',DN],[s1,'S1',UP],[s2,'S2',UP]])R.segs.push({i1:x.a,p1:v,i2:x.b,p2:v,c,w:t==='P'?1.8:1.2,dash:t==='P'?null:[5,4],label:t});
      const hit={};
      for(let j=x.a+1;j<=x.b;j++){const a=C.a(j);
        for(const [v,t,up] of [[s1,p,1],[s2,s1,2]])if(!hit[up]&&C.l[j]<=v&&C.c[j]>v&&C.c[j]>C.o[j]&&C.c[j-1]>v-.5*a){hit[up]=1;put(C,R,j,Math.min(v,C.l[j])-.5*a,{tp:t,min:1})}
        for(const [v,t,dn] of [[r1,p,-1],[r2,r1,-2]])if(!hit[dn]&&C.h[j]>=v&&C.c[j]<v&&C.c[j]<C.o[j]&&C.c[j-1]<v+.5*a){hit[dn]=1;put(C,R,j,Math.max(v,C.h[j])+.5*a,{tp:t,min:1},-1)}}}
    return fin(R)},

  /* --- machine learning / statistics --- */
  lor:C=>{ /* k nearest neighbours with Lorentzian distance over 5 features; labels are the next 4 bars, known only afterwards */
    const {h,l,c,n}=C,p=h.map((x,i)=>(x+l[i]+c[i])/3),e=ema(p,10),dv=ema(p.map((x,i)=>e[i]==null?null:Math.abs(x-e[i])),10),w=ema(p.map((x,i)=>dv[i]?(x-e[i])/(.015*dv[i]):null),11),s20=sma(p,20),r14=C.rsi(14),r9=C.rsi(9),ax=adx(h,l,c,20);
    const F=new Float64Array(n*5),ok=new Uint8Array(n);
    for(let i=45;i<n;i++){if(ax[i]==null||w[i]==null)continue;let md=0;for(let k=i-19;k<=i;k++)md+=Math.abs(p[k]-s20[i]);md/=20;ok[i]=1;const z=i*5;
      F[z]=r14[i]/100;F[z+1]=Math.tanh(w[i]/60)/2+.5;F[z+2]=Math.tanh((p[i]-s20[i])/(.015*md||1)/200)/2+.5;F[z+3]=ax[i]/100;F[z+4]=r9[i]/100}
    const pr=new Array(n).fill(0),K=8,D=new Float64Array(K),Y=new Float64Array(K),up=new Float64Array(n);for(let j=0;j+4<n;j++)up[j]=sgn(c[j+4]-c[j]);
    for(let i=Math.max(300,n-3000);i<n;i++){D.fill(1e9);Y.fill(0);const z=i*5,a=F[z],b=F[z+1],e=F[z+2],f=F[z+3],g=F[z+4];
      for(let j=i-4,q=0;j>50&&q<400&&ok[j];j-=4,q++){const u=j*5; /* product of (1+10·|Δ|) keeps the order of the sum of logs */
        const m=(1+Math.abs(a-F[u])*10)*(1+Math.abs(b-F[u+1])*10)*(1+Math.abs(e-F[u+2])*10)*(1+Math.abs(f-F[u+3])*10)*(1+Math.abs(g-F[u+4])*10);
        if(m<D[K-1]){let k=K-1;while(k>0&&D[k-1]>m){D[k]=D[k-1];Y[k]=Y[k-1];k--}D[k]=m;Y[k]=up[j]}}
      let s=0;for(let k=0;k<K;k++)s+=Y[k];pr[i]=s}
    const R=out(),kr=nwLine(c,8,60);line(R,kr.map((x,i)=>i&&x>=kr[i-1]?x:null),UP,2,'Kernel');line(R,kr.map((x,i)=>i&&x<kr[i-1]?x:null),DN,2,'');
    let cur=0;for(let i=Math.max(301,n-2999);i<n;i++){const d=pr[i]>=3?1:pr[i]<=-3?-1:0;if(!d||d===cur||(kr[i]-kr[i-1])*d<=0)continue;if(put(C,R,i,c[i]-d*2.2*C.a(i),{},d)){cur=d;mark(R,i,d>0?l[i]:h[i],'AI '+(pr[i]>0?'+':'−')+Math.abs(pr[i]),d>0?-1:1,{d})}}
    R.exit='opp';return fin(R)},
  nwe:C=>{const {c,n}=C,y=nwLine(c,8,95),e=c.map((x,i)=>y[i]==null?null:Math.abs(x-y[i])),m=sma(e,100),R=out(),u=y.map((x,i)=>m[i]==null?null:x+3*m[i]),d=y.map((x,i)=>m[i]==null?null:x-3*m[i]);
    line(R,u,DN,1.6,'NWE yuqori');line(R,d,UP,1.6,'NWE past');line(R,y,'rgba(139,147,165,.6)',1,'',{dash:[3,3]});
    for(let i=200;i<n;i++){if(c[i-1]<d[i-1]&&c[i]>=d[i])put(C,R,i,minOf(C.l,i-3,i)-.5*C.a(i),{tp:y[i],min:.8});else if(c[i-1]>u[i-1]&&c[i]<=u[i])put(C,R,i,maxOf(C.h,i-3,i)+.5*C.a(i),{tp:y[i],min:.8},-1)}
    return fin(R)},

  /* --- the owner's Telegram channel strategy: geometric range + Alchemist candle formula --- */
  own:C=>{const {o,h,l,c,n}=C,R=out(),e5=C.ema(50),e2=C.ema(200),r=C.rsi(14);
    const pat=i=>{const g=h[i]-l[i];if(g<=0)return null;const b=Math.abs(c[i]-o[i]),up=h[i]-Math.max(o[i],c[i]),lo=Math.min(o[i],c[i])-l[i],pb=Math.abs(c[i-1]-o[i-1]);
      if(c[i]>o[i]&&c[i-1]<o[i-1]&&c[i]>=o[i-1]&&o[i]<=c[i-1]&&b>pb)return[1,'Engulfing'];if(c[i]<o[i]&&c[i-1]>o[i-1]&&c[i]<=o[i-1]&&o[i]>=c[i-1]&&b>pb)return[-1,'Engulfing'];
      if(lo>=2*b&&lo>=.55*g&&c[i]>=l[i]+.6*g)return[1,'Pin bar'];if(up>=2*b&&up>=.55*g&&c[i]<=l[i]+.4*g)return[-1,'Pin bar'];
      const o2=o[i-2],c2=c[i-2],sm=pb<=.35*Math.abs(c2-o2);if(c2<o2&&sm&&c[i]>o[i]&&c[i]>(o2+c2)/2)return[1,'Tong yulduzi'];if(c2>o2&&sm&&c[i]<o[i]&&c[i]<(o2+c2)/2)return[-1,'Oqshom yulduzi'];return null};
    for(let i=210;i<n;i++){const q=pat(i);if(!q)continue;const H=maxOf(h,i-60,i-1),L=minOf(l,i-60,i-1),g=H-L,m=Math.sqrt(H*L),a=C.a(i);if(g<=0||r[i]<35||r[i]>65)continue;
      const d=q[0];if(d>0?!(c[i]>e2[i]&&e5[i]>e2[i]&&l[i]>=L+.214*g&&l[i]<=m):!(c[i]<e2[i]&&e5[i]<e2[i]&&h[i]>=m&&h[i]<=L+.786*g))continue;
      const sl=d>0?minOf(l,i-2,i)-a:maxOf(h,i-2,i)+a,k=Math.abs(c[i]-sl);if(k<.5*a||k>4*a)continue;
      if(put(C,R,i,sl,{rr:1.618,rrs:[1.618,2.618,4.236]},d))mark(R,i,d>0?l[i]:h[i],q[1],d>0?-1:1,{d})}
    const e=n-1,H=maxOf(h,e-60,e-1),L=minOf(l,e-60,e-1),m=Math.sqrt(H*L);
    R.zones.push({i1:e-60,i2:null,top:H,bot:m,dir:-1,label:'Qimmat zona'},{i1:e-60,i2:null,top:m,bot:L,dir:1,label:'Arzon zona'});
    R.segs.push({i1:e-60,p1:m,i2:null,p2:m,c:GOLD,w:2,label:'Geometrik markaz'});
    line(R,e2,'rgba(233,235,240,.55)',1.4,'EMA 200');return fin(R)}
};
/* Nadaraya–Watson kernel average that only looks back */
function nwLine(c,h,N){
  const w=[];let s=0;for(let k=0;k<N;k++){const x=Math.exp(-k*k/(2*h*h));w.push(x);s+=x}
  return c.map((_,i)=>{if(i<N)return null;let y=0;for(let k=0;k<N;k++)y+=w[k]*c[i-k];return y/s});
}

/* ---------- replaying signals on history ----------
   Entry at the next candle's open, one position at a time, spread charged on every trade;
   if one candle touches both stop and target, the stop counts. The last candle is still open, so its signal is only `forming`. */
function simulate(C,R){
  const {o,h,l,c,t,n}=C,spr=C.m.spr||0,T=[],last=n-1;let p=null,k=0,forming=null;
  const close=(j,px,why)=>{p.xi=j;p.xp=px;p.why=why;p.r=(p.dir*(px-p.ep)-spr)/p.risk;T.push(p);p=null};
  for(let j=1;j<n;j++){
    while(k<R.sig.length&&R.sig[k].i<j){const s=R.sig[k++];if(s.i!==j-1)continue;
      if(p&&R.exit==='opp'&&s.dir!==p.dir)close(j,o[j],'opp');
      if(p)continue;
      const ep=o[j],risk=(ep-s.sl)*s.dir,tp=s.tp!=null?s.tp:s.rr?ep+s.dir*s.rr*risk:null;
      if(!(risk>.15*C.a(s.i))||(tp!=null&&(tp-ep)*s.dir<=0))continue;
      p={si:s.i,ei:j,dir:s.dir,ep,sl:s.sl,tp,risk,end:s.end||null,rrs:s.rrs||null};
    }
    if(!p)continue;
    const d=p.dir,tr=R.trail&&R.trail[d]?R.trail[d][j]:null,sl=tr!=null&&j>p.ei&&(tr-p.sl)*d>0?tr:p.sl;
    if(d>0?l[j]<=sl:h[j]>=sl)close(j,j>p.ei?(d>0?Math.min(o[j],sl):Math.max(o[j],sl)):sl,sl===p.sl?'sl':'trail');
    else if(p.tp!=null&&(d>0?h[j]>=p.tp:l[j]<=p.tp))close(j,p.tp,'tp');
    else if(j<last&&((R.out&&R.out[d]&&R.out[d][j])||(p.end&&t[j]+C.sec>=p.end)))close(j,c[j],'rule');
  }
  const f=R.sig[R.sig.length-1];if(f&&f.i===last&&!(p&&p.dir===f.dir))forming=f;
  if(p){p.r=(p.dir*(c[last]-p.ep)-spr)/p.risk;const tr=R.stopAt?R.stopAt(last):R.trail&&R.trail[p.dir]?R.trail[p.dir][last]:null;if(tr!=null&&(tr-p.sl)*p.dir>0&&(c[last]-tr)*p.dir>0)p.tsl=tr}
  return{trades:T,open:p,forming};
}
function statsOf(T){
  const n=T.length;let w=0,gw=0,gl=0,eq=0,pk=0,dd=0,s2=0;const curve=[0];
  for(const x of T){if(x.r>0){w++;gw+=x.r}else gl-=x.r;eq+=x.r;s2+=x.r*x.r;pk=Math.max(pk,eq);dd=Math.max(dd,pk-eq);curve.push(eq)}
  const avg=n?eq/n:0;return{n,wr:n?w/n:0,pf:gl?gw/gl:gw?99:0,net:eq,avg,sd:n>1?Math.sqrt(Math.max(0,s2/n-avg*avg)):0,dd,curve};
}
/* 0–100: how convincing the result is. 50 = coin flip. Few trades and a weak recent 30% pull it back to the middle or below. */
function gradeOf(a,b){
  const f=x=>x.avg/Math.max(x.sd,.8)*Math.sqrt(Math.min(x.n,80)),k=Math.min(1,a.n/20);
  return Math.round(clamp(50+50*Math.tanh((.65*f(a)+.35*f(b))/2.4)*k,1,99));
}
function evaluate(C,id){
  const R=RUN[id](C);if(R.na)return{id,na:R.na,R};
  const S=simulate(C,R),cut=Math.floor(C.n*.7),all=statsOf(S.trades),test=statsOf(S.trades.filter(x=>x.ei>=cut));
  return{id,R,trades:S.trades,open:S.open,forming:S.forming,st:all,test,grade:gradeOf(all,test)};
}
