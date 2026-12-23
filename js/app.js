'use strict';
/* Magnate FX · app flow
   market switching, live candle polling, higher-timeframe checks, strategy tester, boot. */

const S={m:null,tf:null,mode:'chart',data:[],src:'',srcFull:'',srcId:'',A:null,an:null,sig:null,ag:null,mtf:{},mtfAt:0,bt:null,p:null,
  tok:0,timer:null,lastOk:0,prevLen:0,sigKey:'',fails:0};

/* ---------- strategy tester ---------- */
function btSet(p,preset){
  if(preset)$('btPreset').value=preset;
  $('enTrend').checked=p.en.trend;$('enStr').checked=p.en.str;$('enMom').checked=p.en.mom;$('enZone').checked=p.en.zone;
  $('btThr').value=p.thr;$('btThrOut').textContent=p.thr;$('btSl').value=p.slMode;$('btSlAtr').value=p.slAtr;$('btTp').value=p.tpR;$('btSide').value=p.side||'both';
}
function btGet(){
  const n=(id,d,a,b)=>{const v=parseFloat($(id).value);return isFinite(v)?clamp(v,a,b):d};
  return{preset:$('btPreset').value,thr:n('btThr',35,5,95),slMode:$('btSl').value,slAtr:n('btSlAtr',1.5,.3,6),tpR:n('btTp',2,.3,8),side:$('btSide').value,
    en:{trend:$('enTrend').checked,str:$('enStr').checked,mom:$('enMom').checked,zone:$('enZone').checked}};
}
function runBT(){
  S.p=btGet();store.set('bt',S.p);
  if(!S.A)return;
  S.bt=backtest(S.p);renderBT();renderMarkers();
  analyze();refreshPanels();
}
function renderBT(){
  const r=S.bt,el=$('btRes');if(!r)return;
  if(r.err){el.innerHTML='<p class="dn">'+esc(r.err)+'</p>';return}
  const head='<p class="fine" style="margin:0 0 10px">'+esc(S.m.sym)+' · '+S.tf.label+' · '+day(r.from)+' – '+day(r.to)+' · '+r.bars+' sham</p>';
  if(!r.n){el.innerHTML=head+'<p class="mute">Bu sozlamalar bilan savdo topilmadi. Signal kuchi chegarasini pasaytirib koʻring.</p>';return}
  const pf=r.pf===Infinity?'∞':r.pf.toFixed(2);
  const k=(l,v,c)=>'<div><span>'+l+'</span><b class="num '+(c||'')+'">'+v+'</b></div>';
  const W=320,H=110,c=r.curve,mx=Math.max(...c,0),mn=Math.min(...c,0),sx=W/Math.max(1,c.length-1),sy=v=>H-6-(v-mn)/((mx-mn)||1)*(H-12);
  const pts=c.map((v,i)=>(i*sx).toFixed(1)+','+sy(v).toFixed(1)).join(' '),col=r.net>=0?UP:DN;
  const svg='<svg viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none" role="img" aria-label="Kapital egri chizigʻi (R)"><line x1="0" x2="'+W+'" y1="'+sy(0).toFixed(1)+'" y2="'+sy(0).toFixed(1)+'" stroke="#3a4250" stroke-dasharray="3 4"/><polyline points="'+pts+'" fill="none" stroke="'+col+'" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>';
  const rows=r.trades.slice(-8).reverse().map(t=>'<tr><td class="num">'+dt(S.data[t.ei].t)+'</td><td class="'+(t.dir>0?'up':'dn')+'">'+(t.dir>0?'BUY':'SELL')+'</td><td class="num">'+fmt(t.ep)+'</td><td class="num">'+fmt(t.xp)+'</td><td class="num '+(t.r>0?'up':'dn')+'">'+(t.r>0?'+':'')+t.r.toFixed(1)+'R</td></tr>').join('');
  el.innerHTML=head+'<div class="kpi">'+k('Savdolar',r.n)+k('Yutuq',(r.wr*100).toFixed(0)+'%',r.wr>=.5?'up':'')+k('Profit faktor',pf,r.pf>=1?'up':'dn')+
    k('Sof natija',(r.net>0?'+':'')+r.net.toFixed(1)+'R',r.net>=0?'up':'dn')+k('Maks. pasayish','−'+r.dd.toFixed(1)+'R','dn')+k('Ketma-ket zarar',r.ms)+'</div>'+
    '<div class="eq">'+svg+'</div><p class="fine">R = bitta savdodagi risk. Har savdoda kapitalning 1% riski bilan natija ≈ '+(r.net>0?'+':'')+r.net.toFixed(1)+'% (murakkab foizsiz).'+(r.open?' Ochiq savdo: '+(r.open.dir>0?'BUY':'SELL')+' '+fmt(r.open.ep)+'.':'')+'</p>'+
    '<table class="tr"><thead><tr><th>Sana</th><th>Yoʻn.</th><th>Kirish</th><th>Chiqish</th><th>R</th></tr></thead><tbody>'+rows+'</tbody></table>'+
    '<p class="fine">Spred, komissiya va sirpanish hisobga olinmagan. Bir sham ichida SL ham, TP ham tegsa — SL deb hisoblanadi. Oʻtmish natijasi kelajakni kafolatlamaydi.</p>';
}

/* ---------- panels ---------- */
function refreshPanels(){
  renderQuoteHead();renderAI();renderAnalysis();renderOverlay();renderSigLines();renderPosLines();legend(null);updateOTB();renderAcctChip();
}

/* ---------- market + timeframe switching ---------- */
async function go(id,tfId,opts){
  opts=opts||{};
  const m=mkById(id)||mkById('XAUUSD'),tf=tfById(tfId)||S.tf||tfById('1h');
  const changedM=!S.m||S.m.id!==m.id;
  S.m=m;S.tf=tf;const tok=++S.tok;
  if(changedM){S.mtf={};S.mtfAt=0}
  store.set('last',{m:m.id,tf:tf.id});
  const h='#'+m.id+'-'+tf.id;if(!opts.fromHash&&location.hash!==h)history.replaceState(null,'',h);
  markTF();markLists();renderQuoteHead();clearTimeout(S.timer);
  if(m.tv){
    S.mode='tv';S.data=[];S.A=null;S.an=null;S.sig=null;S.ag=null;S.bt=null;
    setTool('cursor');DW.list=[];DW.sel=null;showDwBar();ov.set([],[]);showLoading(false);
    showTV(m);setSrc('live','TradingView grafigi');
    legend(null);renderSigLines();renderPosLines();renderMarkers();renderAI();renderAnalysis();updateOTB();
    $('btRes').innerHTML='<p class="mute">Strategiya testi jonli maʼlumotimiz bor bozorlarda ishlaydi.</p>';
    return;
  }
  const wasTV=S.mode==='tv';S.mode='chart';hideTV();
  if(changedM||wasTV)dwLoad();
  if(DW.tool!=='cursor')setTool('cursor');
  showLoading(true);setSrc('','Ulanmoqda…');
  try{
    if(!m.dec&&m.hl&&!Feed.of(m))await Feed.ensure(dexOf(m));
    const r=await loadCandles(m,tf,COUNT);
    if(tok!==S.tok)return;
    if(r.data.length<30)throw new Error('maʼlumot juda kam');
    S.data=r.data;S.src=r.src;S.srcFull=r.srcFull;S.srcId=r.srcId;S.prevLen=S.data.length;S.sigKey='';
    prep(m,S.data[S.data.length-1].c);
    S.A=computeAll(S.data);S.an=null;
    priceFormat();rebuildInd();renderAll();fitView();
    S.lastOk=Date.now();S.fails=0;
    runBT();
    showLoading(false);setSrc('live','Jonli · '+S.src);
    loadMTF(tok);
  }catch(e){
    if(tok!==S.tok)return;
    showLoading(true,'Maʼlumot yuklanmadi ('+(e&&e.message||'xato')+'). Internetni tekshirib, qayta urinib koʻring.',true);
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
    const rows=S.srcId==='hl'?await fromHL(m.hl,tf,3):await fromBN(m.bn,tf,3);
    if(tok!==S.tok)return;
    const d=S.data;let from=d.length;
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
      if(grew)runBT();else{analyze();refreshPanels()}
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

/* ---------- boot ---------- */
function boot(){
  if(!window.LightweightCharts){showLoading(true,'Grafik kutubxonasi yuklanmadi. Sahifani yangilang.',true);$('retry').onclick=()=>location.reload();return}
  initUI();initChart();initOTB();
  for(const u of document.querySelectorAll('[data-typeic]'))u.setAttribute('href','#'+CTYPES.find(x=>x[0]===ctype)[2]);
  const bp=store.get('bt',null),okP=bp&&bp.en&&PRE[bp.preset];
  btSet(okP?bp:PRE.bal,okP?bp.preset:'bal');S.p=btGet();
  $('btPreset').addEventListener('change',()=>{btSet(PRE[$('btPreset').value]);runBT()});
  $('btThr').addEventListener('input',()=>{$('btThrOut').textContent=$('btThr').value});
  $('btf').addEventListener('change',e=>{if(e.target.id!=='btPreset'&&S.A)runBT()});
  $('btf').addEventListener('submit',e=>{e.preventDefault();if(S.A)runBT()});
  $('retry').addEventListener('click',()=>go(S.m.id,S.tf.id));
  Feed.on(()=>{tickTrade();updateLists();if(!S.data.length)renderQuoteHead();updateOTB()});
  tradeChanged();
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)return;
    Feed.tick();
    if(S.mode==='chart'&&S.data.length&&Date.now()-S.lastOk>12000)poll();
  });
  addEventListener('hashchange',()=>{const [mm,t]=location.hash.slice(1).split('-');if(mkById(mm)&&(mm!==S.m.id||t!==S.tf.id))go(mm,t,{fromHash:true})});
  setView(isPhone()?store.get('view','chart'):'chart');
  const [hm,ht]=decodeURIComponent(location.hash.slice(1)).split('-'),last=store.get('last',{m:'XAUUSD',tf:'1h'});
  const fallback=()=>go(mkById(last.m)?last.m:'XAUUSD',tfById(last.tf)?last.tf:'1h');
  if(mkById(hm))go(hm,tfById(ht)?ht:'1h',{fromHash:true});
  else if(hm)Promise.all([Feed.ensure(''),Feed.ensure('xyz')]).then(()=>{if(mkById(hm))go(hm,tfById(ht)?ht:'1h',{fromHash:true});else fallback()});
  else fallback();
  Feed.tick();
  if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))
    addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
}
boot();
