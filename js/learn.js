'use strict';
/* Magnate FX · learning part
   A small neural network (18 inputs → 12 neurons → 1) learns in the browser which past signals of all strategies worked
   on this very chart. It is trained on the first 70% of history and scored on the last 30% it has never seen,
   so the panel can say plainly when it found nothing useful. Runs inside js/worker.js. */
function signalFeatures(C,T){
  const {o,h,l,c,n}=C,e20=C.ema(20),e50=C.ema(50),e200=C.ema(200),r=C.rsi(14),A=C.atr(14),ad=adx(h,l,c,14),mh=macd(c).hist,tr=C.st().trend,av=sma(A,100),q=Math.tanh;
  const pre={};for(const d of[1,-1]){const k=new Float32Array(n+1);for(const x of T)if(x.dir===d)k[x.si+1]++;for(let i=1;i<=n;i++)k[i]+=k[i-1];pre[d]=k}
  const pos=(i,w)=>{const hi=maxOf(h,i-w,i),lo=minOf(l,i-w,i);return(c[i]-lo)/(hi-lo||1)*2-1};
  return x=>{
    const i=x.si,d=x.dir,a=A[i]||1,k=Math.max(0,i-3),z=(C.t[i]%86400)/86400*2*Math.PI,risk=Math.abs(c[i]-x.sl),rr=x.tp!=null?Math.abs(x.tp-c[i])/(risk||1):0;
    return[d*q((c[i]-e50[i])/a/3),e200[i]!=null?d*q((c[i]-e200[i])/a/8):0,d*q((e20[i]-e20[Math.max(0,i-5)])/a),(ad[i]||20)/50,d*(r[i]-50)/25,q(((av[i]?a/av[i]:1)-1)*2),
      d*tr[i],d*q((mh[i]||0)/a*4),d*pos(i,50),d*pos(i,200),d*q((c[i]-o[i])/a),q((pre[d][i+1]-pre[d][k]-1)/3),q((pre[-d][i+1]-pre[-d][k])/3),Math.sin(z),Math.cos(z),q(risk/a-2),rr?q((rr-2)/2):-1,x.tp==null?1:0];
  };
}
function trainNet(X,y,G,nG){
  const d=X[0].length,n=X.length,H=12;let seed=7,b=0,mb=0,vb=0,t=0;
  const rnd=()=>(seed=seed*16807%2147483647)/2147483647-.5;
  const P=[Float64Array.from({length:H*d},()=>rnd()*1.2/Math.sqrt(d)),new Float64Array(H),Float64Array.from({length:H},rnd),new Float64Array(nG)];
  const M=P.map(p=>new Float64Array(p.length)),V=P.map(p=>new Float64Array(p.length)),h=new Float64Array(H),idx=X.map((_,i)=>i),[W,B,O,U]=P;
  const run=(x,s)=>{let z=b+U[s];for(let j=0;j<H;j++){let a=B[j];for(let k=0;k<d;k++)a+=W[j*d+k]*x[k];h[j]=Math.tanh(a);z+=O[j]*h[j]}return 1/(1+Math.exp(-z))};
  for(let e=0;e<25;e++){
    for(let i=n-1;i>0;i--){const j=Math.floor((rnd()+.5)*(i+1));[idx[i],idx[j]]=[idx[j],idx[i]]}
    for(let q=0;q<n;q+=64){
      const g=P.map(p=>new Float64Array(p.length)),m=Math.min(n,q+64)-q;let gb=0;
      for(let z=q;z<q+m;z++){const i=idx[z],x=X[i],er=run(x,G[i])-y[i];gb+=er;g[3][G[i]]+=er;
        for(let j=0;j<H;j++){g[2][j]+=er*h[j];const bk=er*O[j]*(1-h[j]*h[j]);g[1][j]+=bk;for(let k=0;k<d;k++)g[0][j*d+k]+=bk*x[k]}}
      t++;const c1=1-.9**t,c2=1-.999**t;
      P.forEach((p,a)=>{for(let i=0;i<p.length;i++){const w=g[a][i]/m+(a===1?0:.003*p[i]);M[a][i]=.9*M[a][i]+.1*w;V[a][i]=.999*V[a][i]+.001*w*w;p[i]-=.004*(M[a][i]/c1)/(Math.sqrt(V[a][i]/c2)+1e-8)}});
      gb/=m;mb=.9*mb+.1*gb;vb=.999*vb+.001*gb*gb;b-=.004*(mb/c1)/(Math.sqrt(vb/c2)+1e-8);
    }
  }
  return run;
}
/* rows: evaluate() results of every strategy on one chart. Returns the honest score of the network and the win chance of each live signal. */
function learnSignals(C,rows){
  const T=[];rows.forEach((r,g)=>{for(const x of r.trades||[])if(x.si>=60)T.push(Object.assign({g},x))});
  const cut=Math.floor(C.n*.7),tr=T.filter(x=>x.xi<cut),te=T.filter(x=>x.ei>=cut);if(tr.length<300||te.length<80)return null;
  const F=signalFeatures(C,T),fit=a=>trainNet(a.map(F),a.map(x=>x.r>0?1:0),a.map(x=>x.g),rows.length),avg=a=>a.reduce((s,x)=>s+x.r,0)/(a.length||1);
  const f=fit(tr),sc=te.map(x=>[f(F(x),x.g),x]).sort((a,b)=>b[0]-a[0]),k=Math.floor(sc.length/3),top=avg(sc.slice(0,k).map(x=>x[1])),rest=avg(sc.slice(k).map(x=>x[1]));
  const all=fit(T),p={};
  rows.forEach((r,g)=>{const x=r.forming?{si:r.forming.i,dir:r.forming.dir,sl:r.forming.sl,tp:r.forming.tp!=null?r.forming.tp:r.forming.rr?C.c[r.forming.i]+r.forming.dir*r.forming.rr*Math.abs(C.c[r.forming.i]-r.forming.sl):null}:r.open;if(x&&x.si>=60)p[r.id]=all(F(x),g)});
  return{train:tr.length,test:te.length,top,rest,useful:top>rest+.03&&top>0,p};
}
