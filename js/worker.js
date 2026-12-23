'use strict';
/* Magnate FX · ranking worker: replays every strategy on the loaded chart and trains the signal network, off the main thread */
const q=self.location.search;
importScripts('core.js'+q,'strategies.js'+q,'learn.js'+q);
const slim=s=>({n:s.n,wr:s.wr,pf:s.pf,net:s.net,avg:s.avg,dd:s.dd});
self.onmessage=e=>{
  const {tok,m,sec,d,ids}=e.data,C=mkCtx(d,m,sec),rows=[];let batch=[];
  for(const id of ids||Object.keys(RUN)){
    let r;try{r=evaluate(C,id)}catch(err){r={id,na:'xato'}}
    rows.push(r);
    const x=r.na?{id,na:r.na}:{id,grade:r.grade,st:slim(r.st),test:slim(r.test),curve:r.st.curve,
      now:r.forming?{dir:r.forming.dir,ago:0,forming:true,sl:r.forming.sl,tp:r.forming.tp}:r.open?{dir:r.open.dir,ago:C.n-1-r.open.ei,ep:r.open.ep,sl:r.open.sl,tp:r.open.tp,r:r.open.r}:null};
    batch.push(x);if(batch.length>=6){postMessage({tok,rows:batch});batch=[]}
  }
  postMessage({tok,rows:batch});
  let net=null;try{net=learnSignals(C,rows)}catch(err){}
  postMessage({tok,done:true,net});
};
