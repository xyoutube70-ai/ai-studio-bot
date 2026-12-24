'use strict';
/* Magnate FX · app flow: market switching, live candles, higher-timeframe checks, start-up. Shared by the site and the app. */

const S={m:null,tf:null,mode:'chart',data:[],src:'',srcFull:'',srcId:'',A:null,an:null,sig:null,ag:null,mtf:{},mtfAt:0,
  tok:0,timer:null,lastOk:0,prevLen:0,sigKey:'',fails:0};

function refreshPanels(){
  renderQuoteHead();renderAI();renderAnalysis();renderOverlay();renderSigLines();legend(null);
  if(TRADER){renderPosLines();updateOTB();renderAcctChip()}
}

/* ---------- market + timeframe switching ---------- */
const candleCache=new Map();
async function candles(m,tf){
  const key=m.id+'|'+tf.id,c=candleCache.get(key);
  if(c&&Date.now()-c.at<Math.min(45000,tf.sec*400))return c.r;
  const r=await loadCandles(m,tf,COUNT);candleCache.set(key,{at:Date.now(),r});if(candleCache.size>8)candleCache.delete(candleCache.keys().next().value);
  return r;
}
async function go(id,tfId,opts){
  opts=opts||{};
  const m=mkById(id)||mkById('XAUUSD'),tf=tfById(tfId)||S.tf||tfById('1h');
  const changedM=!S.m||S.m.id!==m.id;
  S.m=m;S.tf=tf;const tok=++S.tok;
  if(changedM){S.mtf={};S.mtfAt=0}
  store.set('last',{m:m.id,tf:tf.id});rankReset();
  const h='#'+m.id+'-'+tf.id;if(!opts.fromHash&&location.hash!==h)history.replaceState(null,'',h);
  markTF();markLists();renderQuoteHead();clearTimeout(S.timer);
  if(m.tv){
    S.mode='tv';S.data=[];S.A=null;S.an=null;S.sig=null;S.ag=null;
    setTool('cursor');DW.list=[];DW.sel=null;showDwBar();ov.set([],[]);showLoading(false);
    showTV(m);setSrc('live','TradingView grafigi');
    stratRun();refreshPanels();renderRank();
    return;
  }
  const wasTV=S.mode==='tv';S.mode='chart';hideTV();
  if(changedM||wasTV)dwLoad();
  if(DW.tool!=='cursor')setTool('cursor');
  showLoading(true);setSrc('','Ulanmoqda…');
  try{
    if(!m.dec&&m.hl&&!Feed.of(m))await Feed.ensure(dexOf(m));
    const r=await candles(m,tf);
    if(tok!==S.tok)return;
    if(r.data.length<30)throw new Error('maʼlumot juda kam');
    S.data=r.data;S.src=r.src;S.srcFull=r.srcFull;S.srcId=r.srcId;S.prevLen=S.data.length;S.sigKey='';
    prep(m,S.data[S.data.length-1].c);
    S.A=computeAll(S.data);S.an=null;ST.C=null;
    priceFormat();rebuildInd();renderAll();fitView();
    S.lastOk=Date.now();S.fails=0;
    analyze();stratRun(true);refreshPanels();
    showLoading(false);setSrc('live','Jonli · '+S.src);
    setTimeout(()=>{if(tok===S.tok)rankStart()},350);
    loadMTF(tok);
  }catch(e){
    if(tok!==S.tok)return;
    console.error(e);
    showLoading(true,e&&e.message==='maʼlumot juda kam'?'Bu taymfreymda maʼlumot juda kam. Boshqa taymfreymni tanlang.':'Maʼlumot yuklanmadi. Internetni tekshirib, qayta urinib koʻring.',true);
    setSrc('err','Ulanish yoʻq');
  }
  schedule();
}
function schedule(ms){clearTimeout(S.timer);S.timer=setTimeout(poll,ms||5000)}
async function poll(){
  if(S.mode!=='chart')return;
  if(document.hidden||!S.data.length){schedule();return}
  const tok=S.tok,m=S.m,tf=S.tf;
  try{
    const d=S.data,miss=clamp(Math.ceil((Date.now()/1000-d[d.length-1].t)/tf.sec)+2,3,COUNT);
    const rows=S.srcId==='hl'?await fromHL(m.hl,tf,miss):await fromBN(m.bn,tf,miss);
    if(tok!==S.tok)return;
    let from=d.length;
    for(const r of rows){
      const last=d[d.length-1];
      if(r.t===last.t){d[d.length-1]=r;from=Math.min(from,d.length-1)}
      else if(r.t>last.t){d.push(r);from=Math.min(from,d.length-1)}
    }
    S.lastOk=Date.now();S.fails=0;
    if(from<d.length){
      const grew=d.length>S.prevLen;S.prevLen=d.length;
      S.A=computeAll(d);
      renderTail(grew?from-1:from);
      analyze();stratRun();refreshPanels();
      if(grew&&!ST.busy&&Date.now()-ST.at>290000)rankStart();
    }
    setSrc('live','Jonli · '+S.src+' · '+clock(Date.now()));
    if(Date.now()-S.mtfAt>120000)loadMTF(tok);
  }catch(e){
    S.fails++;
    if(Date.now()-S.lastOk>45000)setSrc('stale','Yangilanish kechikmoqda…');
  }
  schedule(S.fails?Math.min(30000,5000*2**S.fails):5000);
}
const mtfCache=new Map();
async function loadMTF(tok){
  S.mtfAt=Date.now();
  for(const id of MTF_IDS){
    if(tok!==S.tok)return;
    const key=S.m.id+'|'+id,c=mtfCache.get(key);
    if(c&&Date.now()-c.at<120000){S.mtf[id]=c.val;continue}
    try{
      const d=id===S.tf.id?S.data:(await loadCandles(S.m,tfById(id),400,S.srcId)).data;
      if(tok!==S.tok)return;
      const val=htfEval(d);mtfCache.set(key,{at:Date.now(),val});S.mtf[id]=val;
    }catch(e){S.mtf[id]=null}
  }
  if(tok===S.tok&&S.A){analyze();refreshPanels()}
}

/* ---------- start-up ---------- */
function openFromHash(){
  const [hm,ht]=decodeURIComponent(location.hash.slice(1)).split('-'),last=store.get('last',{m:'XAUUSD',tf:'1h'});
  const fallback=()=>go(mkById(last.m)?last.m:'XAUUSD',tfById(last.tf)?last.tf:'1h');
  if(mkById(hm))go(hm,tfById(ht)?ht:'1h',{fromHash:true});
  else if(hm)Promise.all([Feed.ensure(''),Feed.ensure('xyz')]).then(()=>{if(mkById(hm))go(hm,tfById(ht)?ht:'1h',{fromHash:true});else fallback()});
  else fallback();
}
function boot(){
  if(!window.LightweightCharts){showLoading(true,'Grafik kutubxonasi yuklanmadi. Sahifani yangilang.',true);$('retry').onclick=()=>location.reload();return}
  /* links from the strategy guide: ?s=supertrend puts that strategy on the chart */
  const want=new URLSearchParams(location.search).get('s');
  if(want&&S_BY[want]){ST.on=[want].concat(ST.on.filter(x=>x!==want)).slice(0,ST_MAX);ST.sel=want;store.set('strats',ST.on);history.replaceState(null,'',location.pathname+location.hash)}
  initUI();initChart();if(TRADER)initTrade();
  for(const u of document.querySelectorAll('[data-typeic]'))u.setAttribute('href','#'+CTYPES.find(x=>x[0]===ctype)[2]);
  $('retry').addEventListener('click',()=>go(S.m.id,S.tf.id));
  Feed.on(()=>{updateLists();if(!S.data.length)renderQuoteHead();if(TRADER){tickTrade();updateOTB()}});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)return;
    Feed.tick();
    if(S.mode==='chart'&&S.data.length&&Date.now()-S.lastOk>12000)poll();
  });
  addEventListener('hashchange',()=>{const [mm,t]=location.hash.slice(1).split('-');if(mkById(mm)&&(mm!==S.m.id||t!==S.tf.id))go(mm,t,{fromHash:true})});
  if(isPhone())setView(want?'chart':store.get('view','chart'));
  openFromHash();Feed.tick();
  if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))
    addEventListener('load',()=>navigator.serviceWorker.register(BASE+'sw.js').catch(()=>{}));
}
boot();
