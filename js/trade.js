'use strict';
/* Magnate Trader · demo trading
   virtual account in this browser: market and pending orders, SL/TP, live profit, margin, stop-out, history, journal.
   Loaded by the app only; the Magnate FX site has no trading. */

const ACC_DEF={bal:10000,start:10000,lev:100,pos:[],ord:[],hist:[],log:[],seq:1,oneClick:true,seen:0};
const ACC=(()=>{const a=Object.assign({},ACC_DEF,store.get('acc',{}));for(const k of['pos','ord','hist','log'])if(!Array.isArray(a[k]))a[k]=[];return a})();
const accSave=()=>store.set('acc',ACC);
Feed.need.push(()=>ACC.pos.concat(ACC.ord).map(p=>p.sym));
const LEVS=[30,50,100,200,500];
const ORD_NAME={buyLimit:'Buy Limit',sellLimit:'Sell Limit',buyStop:'Buy Stop',sellStop:'Sell Stop'};
const REASON={manual:'qoʻlda',sl:'stop-loss',tp:'take-profit',so:'stop-out',robot:'robot yopdi'};
const botTag=p=>p.rb?' · robot'+(S_BY[p.st]?' '+S_BY[p.st].name:''):'';

/* ---------- prices + math ---------- */
function midOf(m){
  if(!m)return null;
  if(S.m&&m.id===S.m.id&&S.mode==='chart'&&S.data.length&&Date.now()-S.lastOk<20000)return S.data[S.data.length-1].c;
  const f=Feed.of(m);return f?f.mark:null;
}
const qt=m=>m?quoteOf(m,midOf(m)):null;
const conv=(m,px)=>m.q==='JPY'?1/px:1;
const plAt=(p,m,px)=>(px-p.op)*p.dir*p.vol*m.cs*conv(m,px);
const marginFor=(m,vol,price)=>(m.q==='JPY'?vol*m.cs:vol*m.cs*price)/ACC.lev;
function accStats(){
  let fl=0,mg=0;
  for(const p of ACC.pos){
    const m=mkById(p.sym);if(!m)continue;
    const q=qt(m);if(q){p.cur=p.dir>0?q.bid:q.ask;p.pl=plAt(p,m,p.cur)}
    fl+=p.pl||0;mg+=marginFor(m,p.vol,p.op);
  }
  const eq=ACC.bal+fl;
  return{bal:ACC.bal,eq,fl,mg,free:eq-mg,lvl:mg>0?eq/mg*100:null};
}
const normVol=v=>{v=Math.round(parseFloat(String(v).replace(',','.'))*100)/100;return isFinite(v)?clamp(v,0,500):0};
function logT(msg,kind){ACC.log.unshift({t:Date.now(),msg,kind:kind||''});if(ACC.log.length>300)ACC.log.length=300}
function fail(msg){toast(msg,'err');const e=$('tErr');if(e&&$('ordDlg').open)e.textContent=msg;return null}
function stopsErr(dir,ref,sl,tp){
  if(sl!=null&&(dir>0?sl>=ref:sl<=ref))return 'Stop-loss '+(dir>0?'narxdan past':'narxdan yuqori')+' boʻlishi kerak';
  if(tp!=null&&(dir>0?tp<=ref:tp>=ref))return 'Take-profit '+(dir>0?'narxdan yuqori':'narxdan past')+' boʻlishi kerak';
  return null;
}
const num=v=>{if(v==null||v==='')return null;const x=parseFloat(String(v).replace(',','.'));return isFinite(x)&&x>0?x:null};

/* ---------- actions ---------- */
function openMarket(id,dir,vol,sl,tp,note,extra){
  const m=mkById(id);if(!m||m.tv)return fail('Bu bozorda demo savdo mavjud emas');
  const q=qt(m);if(!q)return fail('Narx hali kelmadi — bir necha soniya kuting');
  vol=normVol(vol);if(!(vol>=.01))return fail('Lot hajmi kamida 0.01 boʻlishi kerak');
  const e=stopsErr(dir,dir>0?q.bid:q.ask,sl,tp);if(e)return fail(e);
  const price=dir>0?q.ask:q.bid,need=marginFor(m,vol,price),st=accStats();
  if(need>st.free)return fail('Erkin marja yetarli emas: kerak '+usd(need)+', bor '+usd(st.free));
  const p=Object.assign({id:ACC.seq++,sym:id,dir,vol,op:price,sl:sl||null,tp:tp||null,t:Date.now()},extra||{});
  ACC.pos.push(p);
  logT('#'+p.id+' '+(dir>0?'BUY':'SELL')+' '+vol.toFixed(2)+' '+m.sym+' @ '+fmt(price,m.dec)+(note?' · '+note:''),dir>0?'up':'dn');
  accSave();tradeChanged();
  toast((dir>0?'BUY ':'SELL ')+vol.toFixed(2)+' '+m.sym+' ochildi — '+fmt(price,m.dec),dir>0?'up':'dn');
  return p;
}
function placePending(id,type,vol,price,sl,tp){
  const m=mkById(id);if(!m||m.tv)return fail('Bu bozorda demo savdo mavjud emas');
  const q=qt(m);if(!q)return fail('Narx hali kelmadi — bir necha soniya kuting');
  vol=normVol(vol);if(!(vol>=.01))return fail('Lot hajmi kamida 0.01 boʻlishi kerak');
  if(!(price>0))return fail('Buyurtma narxini kiriting');
  const ok={buyLimit:price<q.ask,sellLimit:price>q.bid,buyStop:price>q.ask,sellStop:price<q.bid}[type];
  if(!ok)return fail(ORD_NAME[type]+' narxi '+({buyLimit:'joriy narxdan past',sellLimit:'joriy narxdan yuqori',buyStop:'joriy narxdan yuqori',sellStop:'joriy narxdan past'}[type])+' boʻlishi kerak');
  const dir=type.startsWith('buy')?1:-1,e=stopsErr(dir,price,sl,tp);if(e)return fail(e);
  const o={id:ACC.seq++,sym:id,type,dir,vol,price,sl:sl||null,tp:tp||null,t:Date.now()};
  ACC.ord.push(o);logT('#'+o.id+' '+ORD_NAME[type]+' '+vol.toFixed(2)+' '+m.sym+' @ '+fmt(price,m.dec)+' qoʻyildi');
  accSave();tradeChanged();toast(ORD_NAME[type]+' qoʻyildi: '+m.sym+' @ '+fmt(price,m.dec));
  return o;
}
function closePos(pid,reason,at,when){
  const k=ACC.pos.findIndex(p=>p.id===pid);if(k<0)return;
  const p=ACC.pos[k],m=mkById(p.sym);if(!m)return;
  let px=at;if(px==null){const q=qt(m);px=q?(p.dir>0?q.bid:q.ask):null}
  if(px==null)return fail('Narx yoʻq — biroz kutib qayta urinib koʻring');
  const pl=plAt(p,m,px);
  ACC.bal+=pl;ACC.pos.splice(k,1);
  ACC.hist.unshift({id:p.id,sym:p.sym,dir:p.dir,vol:p.vol,op:p.op,cp:px,sl:p.sl,tp:p.tp,ot:p.t,ct:when||Date.now(),pl,reason:reason||'manual',rb:p.rb,st:p.st});
  if(ACC.hist.length>500)ACC.hist.length=500;
  logT('#'+p.id+' '+m.sym+' yopildi ('+REASON[reason||'manual']+') @ '+fmt(px,m.dec)+' · '+usd(pl,true),pl>=0?'up':'dn');
  accSave();tradeChanged();
  toast('#'+p.id+' '+m.sym+' yopildi: '+usd(pl,true)+(reason&&reason!=='manual'?' · '+REASON[reason]:''),pl>=0?'up':'dn');
}
function modifyPos(pid,sl,tp){
  const p=ACC.pos.find(x=>x.id===pid)||ACC.ord.find(x=>x.id===pid);if(!p)return false;
  const m=mkById(p.sym),q=qt(m);
  const ref=p.type?p.price:(q?(p.dir>0?q.bid:q.ask):null);
  if(ref!=null){const e=stopsErr(p.dir,ref,sl,tp);if(e){fail(e);return false}}
  p.sl=sl||null;p.tp=tp||null;
  logT('#'+p.id+' oʻzgartirildi: SL '+(p.sl?fmt(p.sl,m.dec):'—')+', TP '+(p.tp?fmt(p.tp,m.dec):'—'));
  accSave();tradeChanged();toast('#'+p.id+' saqlandi');return true;
}
function cancelOrd(oid){
  const k=ACC.ord.findIndex(o=>o.id===oid);if(k<0)return;
  const o=ACC.ord[k],m=mkById(o.sym);ACC.ord.splice(k,1);
  logT('#'+o.id+' '+ORD_NAME[o.type]+' '+(m?m.sym:o.sym)+' bekor qilindi');accSave();tradeChanged();toast('Buyurtma #'+o.id+' bekor qilindi');
}
/* prices kept moving while the app was closed: replay the missed candles so stops, targets and pending orders behave as they would have */
let catching=false;
async function catchUp(){
  if(catching)return;catching=true;
  const last=ACC.seen,gap=(Date.now()-last)/1000,tf=tfById(gap<20*3600?'1m':gap<4*86400?'5m':'1h');let n=0;
  for(const id of new Set(ACC.pos.concat(ACC.ord).map(p=>p.sym))){
    const m=mkById(id);if(!m)continue;let r;
    try{r=await loadCandles(m,tf,Math.min(1500,Math.ceil(gap/tf.sec)+2))}catch(e){continue}
    prep(m,r.data[r.data.length-1].c);
    for(const b of r.data){
      if((b.t+tf.sec)*1000<=last)continue;const hs=quoteOf(m,b.c),h=hs.ask-hs.mid,at=b.t*1000;
      for(const o of ACC.ord.filter(o=>o.sym===id)){
        if(!{buyLimit:b.l+h<=o.price,sellLimit:b.h-h>=o.price,buyStop:b.h+h>=o.price,sellStop:b.l-h<=o.price}[o.type])continue;
        ACC.ord=ACC.ord.filter(x=>x!==o);ACC.pos.push({id:o.id,sym:id,dir:o.dir,vol:o.vol,op:o.price,sl:o.sl,tp:o.tp,t:at,nb:b.t});n++}
      for(const p of ACC.pos.filter(p=>p.sym===id&&p.nb!==b.t&&p.t<at+tf.sec*1000)){
        if(p.sl!=null&&(p.dir>0?b.l-h<=p.sl:b.h+h>=p.sl)){closePos(p.id,'sl',p.sl,at);n++}
        else if(p.tp!=null&&(p.dir>0?b.h-h>=p.tp:b.l+h<=p.tp)){closePos(p.id,'tp',p.tp,at);n++}}
    }
  }
  ACC.seen=Date.now();accSave();tradeChanged();catching=false;
  if(n)toast('Ilova yopiq turganda '+n+' ta savdo hodisasi boʻldi. Tarixni koʻring.');
}
function tickTrade(){
  if(catching)return;
  if((ACC.pos.length||ACC.ord.length)&&ACC.seen&&Date.now()-ACC.seen>90000){catchUp();return}
  ACC.seen=Date.now();accSave();
  let changed=false;
  for(const o of ACC.ord.slice()){
    const m=mkById(o.sym),q=qt(m);if(!q)continue;
    const hit=o.type==='buyLimit'?q.ask<=o.price:o.type==='sellLimit'?q.bid>=o.price:o.type==='buyStop'?q.ask>=o.price:q.bid<=o.price;
    if(!hit)continue;
    ACC.ord=ACC.ord.filter(x=>x!==o);changed=true;
    if(marginFor(m,o.vol,o.price)>accStats().free){logT('#'+o.id+' '+ORD_NAME[o.type]+' bekor qilindi: marja yetarli emas','dn');continue}
    ACC.pos.push({id:o.id,sym:o.sym,dir:o.dir,vol:o.vol,op:o.price,sl:o.sl,tp:o.tp,t:Date.now()});
    logT('#'+o.id+' '+ORD_NAME[o.type]+' '+m.sym+' bajarildi @ '+fmt(o.price,m.dec),o.dir>0?'up':'dn');
    toast(ORD_NAME[o.type]+' bajarildi: '+m.sym+' @ '+fmt(o.price,m.dec),o.dir>0?'up':'dn');
  }
  if(changed){accSave();tradeChanged()}
  for(const p of ACC.pos.slice()){
    const m=mkById(p.sym),q=qt(m);if(!q)continue;
    if(p.sl!=null&&(p.dir>0?q.bid<=p.sl:q.ask>=p.sl)){closePos(p.id,'sl',p.sl);continue}
    if(p.tp!=null&&(p.dir>0?q.bid>=p.tp:q.ask<=p.tp))closePos(p.id,'tp',p.tp);
  }
  let st=accStats(),guard=0;
  while(st.lvl!=null&&st.lvl<50&&ACC.pos.length&&guard++<20){
    const worst=ACC.pos.slice().sort((a,b)=>(a.pl||0)-(b.pl||0))[0];closePos(worst.id,'so');st=accStats();
  }
  renderTradeLive();
}

/* ---------- rendering ---------- */
function tradeChanged(){renderTrade();renderHist();renderLog();renderPosLines();renderAcctChip();if(S.ag)renderAI()}
function sumHTML(st){
  const lv=st.lvl==null?'—':st.lvl.toFixed(0)+'%';
  return '<span>Balans<b>'+usd(st.bal)+'</b></span><span>Kapital<b>'+usd(st.eq)+'</b></span><span>Marja<b>'+usd(st.mg)+'</b></span><span>Erkin marja<b>'+usd(st.free)+'</b></span><span>Marja darajasi<b>'+lv+'</b></span>';
}
function renderAcctChip(){
  const st=accStats();
  $('hEq').textContent=usd(st.eq);
  $('asum').innerHTML=sumHTML(st);
  const n=ACC.pos.length,o=ACC.ord.length;
  $('posCnt').textContent=n+o?String(n+o):'';
  const b=$('tabPos');b.hidden=!n;b.textContent=n;
}
function posRow(p){
  const m=mkById(p.sym)||{sym:p.sym,dec:2},isO=!!p.type,d=m.dec;
  const tag=isO?'<span class="tag '+(p.dir>0?'buy':'sell')+'">'+ORD_NAME[p.type].toUpperCase()+' '+p.vol.toFixed(2)+'</span>':'<span class="tag '+(p.dir>0?'buy':'sell')+'">'+(p.dir>0?'BUY':'SELL')+' '+p.vol.toFixed(2)+'</span>';
  const px=isO?'<span>Narx: <b>'+fmt(p.price,d)+'</b> · joriy <b data-cur="'+p.id+'">'+(p.cur!=null?fmt(p.cur,d):'—')+'</b></span>'
              :'<span>'+fmt(p.op,d)+' → <b data-cur="'+p.id+'">'+(p.cur!=null?fmt(p.cur,d):'—')+'</b></span>';
  const sub='<span class="sub">SL '+(p.sl?fmt(p.sl,d):'—')+' · TP '+(p.tp?fmt(p.tp,d):'—')+' · #'+p.id+esc(botTag(p))+'</span>';
  const pl=isO?'<div class="c-pl mute">kutmoqda</div>':'<div class="c-pl num '+((p.pl||0)>=0?'up':'dn')+'" data-pl="'+p.id+'">'+usd(p.pl||0,true)+'</div>';
  return '<div class="prow" data-id="'+p.id+'"><div class="c-sym"><b>'+esc(m.sym)+'</b>'+tag+'</div><div class="c-px num">'+px+sub+'</div>'+pl+
    '<div class="c-act"><button type="button" data-act="edit" aria-label="SL/TP oʻzgartirish" title="SL/TP"><svg class="ic sm"><use href="#i-pen"/></svg></button><button type="button" class="cls" data-act="'+(isO?'cancel':'close')+'" aria-label="'+(isO?'Bekor qilish':'Yopish')+'" title="'+(isO?'Bekor qilish':'Yopish')+'"><svg class="ic sm"><use href="#i-x"/></svg></button></div></div>';
}
function renderTrade(){
  const st=accStats(),el=$('p-trade');
  for(const o of ACC.ord){const m=mkById(o.sym),q=qt(m);o.cur=q?(o.dir>0?q.ask:q.bid):null}
  const lv=st.lvl==null?'—':st.lvl.toFixed(0)+'%';
  let h='<div class="tw"><div class="msum num"><div class="eqv"><span>Kapital</span><b>'+usd(st.eq)+'</b></div>'+
    '<div><span>Balans</span><b>'+usd(st.bal)+'</b></div><div><span>Foyda</span><b class="'+(st.fl>=0?'up':'dn')+'">'+usd(st.fl,true)+'</b></div>'+
    '<div><span>Marja</span><b>'+usd(st.mg)+'</b></div><div><span>Erkin marja</span><b>'+usd(st.free)+'</b></div><div><span>Marja darajasi</span><b>'+lv+'</b></div><div><span>Leverage</span><b>1:'+ACC.lev+'</b></div></div>'+
    '<div class="tbar"><button class="btn gold sm" type="button" id="newOrd"><svg class="ic"><use href="#i-plus"/></svg>Yangi buyurtma</button>'+
    '<button class="btn sm" type="button" data-open="accDlg"><svg class="ic"><use href="#i-wallet"/></svg>Hisob</button><span class="grow"></span>'+
    (ACC.pos.length>1?'<button class="btn ghost sm" type="button" id="closeAll">Hammasini yopish</button>':'')+'</div>';
  if(!ACC.pos.length&&!ACC.ord.length){
    h+='<p class="empty">Ochiq savdo yoʻq. Grafikdagi <b>SELL / BUY</b> tugmalari yoki «Yangi buyurtma» bilan oching. Bu virtual hisob, haqiqiy pul ishlatilmaydi.</p>';
  }else{
    h+='<div class="thead"><span>Belgi</span><span>Narx · SL · TP</span><span>Foyda</span><span></span></div>';
    if(ACC.pos.length)h+=ACC.pos.map(posRow).join('');
    if(ACC.ord.length)h+='<div class="sect">Kutilayotgan buyurtmalar</div>'+ACC.ord.map(posRow).join('');
  }
  el.innerHTML=h+'</div>';
}
function renderTradeLive(){
  const st=accStats();
  for(const p of ACC.pos){
    const m=mkById(p.sym);if(!m)continue;
    const c=document.querySelector('[data-cur="'+p.id+'"]');if(c&&p.cur!=null)c.textContent=fmt(p.cur,m.dec);
    const e=document.querySelector('[data-pl="'+p.id+'"]');if(e){e.textContent=usd(p.pl||0,true);e.className='c-pl num '+((p.pl||0)>=0?'up':'dn')}
  }
  for(const o of ACC.ord){
    const m=mkById(o.sym),q=qt(m),c=document.querySelector('[data-cur="'+o.id+'"]');
    if(c&&q)c.textContent=fmt(o.dir>0?q.ask:q.bid,m.dec);
  }
  const ms=document.querySelector('#p-trade .msum');
  if(ms){const b=ms.querySelectorAll('b');const lv=st.lvl==null?'—':st.lvl.toFixed(0)+'%';
    [usd(st.eq),usd(st.bal),usd(st.fl,true),usd(st.mg),usd(st.free),lv].forEach((v,k)=>{if(b[k])b[k].textContent=v});
    if(b[2])b[2].className=st.fl>=0?'up':'dn'}
  renderAcctChip();renderPosLines();updateOTB();
}
const HPER=[['d','Bugun',1],['w','Hafta',7],['m','Oy',30],['a','Hammasi',1e5]];
function renderHist(){
  const el=$('p-hist'),per=store.get('hper','a'),days=(HPER.find(x=>x[0]===per)||HPER[3])[2],from=per==='d'?new Date().setHours(0,0,0,0):Date.now()-days*864e5,H=ACC.hist.filter(x=>x.ct>=from);
  let h='<div class="tw"><div class="chips flat" role="group" aria-label="Davr">'+HPER.map(([k,l])=>'<button type="button" class="chip" data-hper="'+k+'" aria-pressed="'+(k===per)+'">'+l+'</button>').join('')+'</div>';
  if(!H.length){el.innerHTML=h+'<p class="empty">'+(ACC.hist.length?'Bu davrda yopilgan savdo yoʻq.':'Hali yopilgan savdo yoʻq. Birinchi savdongiz natijasi shu yerda chiqadi.')+'</p></div>';return}
  const win=H.filter(x=>x.pl>0),net=H.reduce((s,x)=>s+x.pl,0),gw=win.reduce((s,x)=>s+x.pl,0),gl=gw-net,k=(l,v,c)=>'<div><span>'+l+'</span><b class="'+(c||'')+'">'+v+'</b></div>';let q=0;const cv=[0].concat(H.slice().reverse().map(x=>q+=x.pl));
  h+='<div class="stats num">'+k('Sof natija',usd(net,true),net>=0?'up':'dn')+k('Yutuq',Math.round(win.length/H.length*100)+'% · '+H.length+' savdo')+k('Profit faktor',gl>0?(gw/gl).toFixed(2):'∞')+k('Balans',usd(ACC.bal))+'</div>'+(H.length>1?'<div class="eq">'+eqSVG(cv,90)+'</div>':'');
  h+=H.slice(0,200).map(x=>{const m=mkById(x.sym)||{sym:x.sym,dec:2};return '<button type="button" class="hrow" data-h="'+x.id+'"><span class="c-sym"><b>'+esc(m.sym)+'</b><span class="tag '+(x.dir>0?'buy':'sell')+'">'+(x.dir>0?'BUY':'SELL')+' '+x.vol.toFixed(2)+'</span></span><b class="c-pl num '+(x.pl>=0?'up':'dn')+'">'+usd(x.pl,true)+'</b>'+
    '<span class="c-px num"><span>'+fmt(x.op,m.dec)+' → '+fmt(x.cp,m.dec)+'</span><span class="sub">'+dt(x.ct/1000)+' · '+REASON[x.reason]+esc(botTag(x))+'</span></span></button>'}).join('');
  el.innerHTML=h+'</div>';
}
function renderLog(){
  const el=$('p-log');
  el.innerHTML=ACC.log.length?ACC.log.slice(0,200).map(l=>'<div class="logrow '+l.kind+'"><time class="num">'+clock(l.t)+'</time><span>'+esc(l.msg)+'</span></div>').join(''):'<p class="empty">Jurnal boʻsh.</p>';
}

/* ---------- one-click trading bar ---------- */
function updateOTB(){
  const bar=$('otb'),on=ACC.oneClick&&S.mode==='chart'&&S.m&&!S.m.tv;bar.hidden=!on;if(!on)return;
  const q=qt(S.m);
  $('obBid').textContent=q?fmt(q.bid):'—';$('obAsk').textContent=q?fmt(q.ask):'—';
}
function initOTB(){
  $('obVol').value=(store.get('obVol',.1)).toFixed(2);
  $('otb').addEventListener('click',e=>{
    const v=e.target.closest('[data-obv]');
    if(v){const x=normVol($('obVol').value)||.01,s=x>=10?1:x>=1?.1:.01;$('obVol').value=Math.max(.01,Math.round((x+(v.dataset.obv==='+'?s:-s))*100)/100).toFixed(2);store.set('obVol',normVol($('obVol').value));return}
    const b=e.target.closest('[data-ob]');if(!b)return;
    openMarket(S.m.id,+b.dataset.ob,$('obVol').value,null,null,'bir bosishda');
  });
  $('obVol').addEventListener('change',()=>{const v=normVol($('obVol').value)||.01;$('obVol').value=v.toFixed(2);store.set('obVol',v)});
}

/* ---------- order ticket ---------- */
const OT={dir:1,mode:'market',type:'buyLimit',pxSet:false};
function openTicket(pre){
  if(!S.m||S.m.tv){toast('Bu bozorda demo savdo mavjud emas','err');return}
  pre=pre||{};OT.dir=pre.dir||1;OT.mode=pre.mode||'market';OT.type=pre.type||'buyLimit';OT.pxSet=!!pre.price;
  const m=S.m,q=qt(m),d=m.dec,step=10**-d;
  $('ordT').textContent='Yangi buyurtma · '+m.sym;
  $('ordBody').innerHTML=
    '<div class="qrow num"><div class="qbox sell"><span>SELL (BID)</span><b id="tBid">'+(q?fmt(q.bid):'—')+'</b></div><div class="qbox buy"><span>BUY (ASK)</span><b id="tAsk">'+(q?fmt(q.ask):'—')+'</b></div></div>'+
    '<div class="seg" role="group" aria-label="Buyurtma turi"><button type="button" data-mode="market">Bozor narxida</button><button type="button" data-mode="pending">Kutilayotgan</button></div>'+
    '<div class="of">'+
      '<label class="fl full" id="tTypeW">Turi<select id="tType"><option value="buyLimit">Buy Limit — pastdan sotib olish</option><option value="sellLimit">Sell Limit — yuqoridan sotish</option><option value="buyStop">Buy Stop — yuqoriga yorib oʻtsa</option><option value="sellStop">Sell Stop — pastga yorib oʻtsa</option></select></label>'+
      '<label class="fl full" id="tPxW">Buyurtma narxi<input id="tPx" inputmode="decimal" autocomplete="off" step="'+step+'"></label>'+
      '<label class="fl">Lot hajmi<div class="stepper"><button type="button" data-st="-" aria-label="Kamaytirish">−</button><input id="tVol" class="num" inputmode="decimal" value="'+(pre.vol||store.get('tVol',.1)).toFixed(2)+'"><button type="button" data-st="+" aria-label="Oshirish">+</button></div></label>'+
      '<label class="fl">Risk (kapitaldan %)<div class="stepper"><input id="tRisk" class="num" inputmode="decimal" value="'+store.get('tRisk',1)+'"><button type="button" id="tCalc" style="width:auto;padding:0 12px;font-size:12.5px;font-weight:700;color:var(--gold)">Lot hisobla</button></div></label>'+
      '<label class="fl">Stop-loss<input id="tSl" inputmode="decimal" autocomplete="off" placeholder="ixtiyoriy"><div class="quick"><button type="button" data-q="slsig">Signal SL</button><button type="button" data-q="slatr">1.5×ATR</button><button type="button" data-q="slx">Yoʻq</button></div></label>'+
      '<label class="fl">Take-profit<input id="tTp" inputmode="decimal" autocomplete="off" placeholder="ixtiyoriy"><div class="quick"><button type="button" data-q="tp1">1R</button><button type="button" data-q="tp2">2R</button><button type="button" data-q="tp3">3R</button><button type="button" data-q="tpx">Yoʻq</button></div></label>'+
    '</div>'+
    '<div class="oinfo num" id="tInfo"></div>'+
    '<p class="err" id="tErr"></p>'+
    '<div class="obtns" id="tBtns"></div>'+
    '<p class="fine">'+esc(m.lot||'')+' · Leverage 1:'+ACC.lev+'. Demo hisob — haqiqiy pul ishlatilmaydi. Spred hisobga olinadi, komissiya va svop yoʻq.</p>';
  if(pre.sl)$('tSl').value=pre.sl.toFixed(d);
  if(pre.tp)$('tTp').value=pre.tp.toFixed(d);
  if(pre.price)$('tPx').value=pre.price.toFixed(d);
  $('tType').value=OT.type;
  const body=$('ordBody');
  body.querySelector('.seg').addEventListener('click',e=>{const b=e.target.closest('[data-mode]');if(b){OT.mode=b.dataset.mode;ticketUI()}});
  $('tType').addEventListener('change',()=>{OT.type=$('tType').value;OT.dir=OT.type.startsWith('buy')?1:-1;if(!OT.pxSet)suggestPx();ticketUI()});
  $('tPx').addEventListener('input',()=>{OT.pxSet=!!$('tPx').value});
  body.addEventListener('input',()=>ticketInfo());
  body.addEventListener('click',e=>{
    const s=e.target.closest('[data-st]');
    if(s){const x=normVol($('tVol').value)||.01,k=x>=10?1:x>=1?.1:.01;$('tVol').value=Math.max(.01,Math.round((x+(s.dataset.st==='+'?k:-k))*100)/100).toFixed(2);ticketInfo();return}
    const qb=e.target.closest('[data-q]');if(qb){quickFill(qb.dataset.q);ticketInfo();return}
    if(e.target.closest('#tCalc')){calcLot();return}
    const sb=e.target.closest('[data-sub]');if(sb)submitTicket(+sb.dataset.sub);
  });
  ticketUI();openDlg('ordDlg');
}
function suggestPx(){
  const m=S.m,q=qt(m);if(!q)return;const a=S.an?S.an.atr:q.mid*.003;
  const p={buyLimit:q.bid-a,sellLimit:q.ask+a,buyStop:q.ask+a,sellStop:q.bid-a}[OT.type];
  $('tPx').value=p.toFixed(m.dec);
}
function ticketUI(){
  for(const b of document.querySelectorAll('#ordBody [data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===OT.mode));
  const pend=OT.mode==='pending';$('tTypeW').hidden=!pend;$('tPxW').hidden=!pend;
  if(pend){OT.dir=OT.type.startsWith('buy')?1:-1;if(!OT.pxSet)suggestPx()}
  const q=qt(S.m);
  $('tBtns').innerHTML=pend
    ?'<button class="btn gold" type="button" data-sub="0" style="grid-column:1/-1">'+ORD_NAME[OT.type]+' qoʻyish</button>'
    :'<button class="btn sell" type="button" data-sub="-1">SELL<small class="num">'+(q?fmt(q.bid):'')+'</small></button><button class="btn buy" type="button" data-sub="1">BUY<small class="num">'+(q?fmt(q.ask):'')+'</small></button>';
  ticketInfo();
}
function ticketEntry(dir){const q=qt(S.m);if(OT.mode==='pending')return num($('tPx').value);return q?(dir>0?q.ask:q.bid):null}
function guessDir(){
  if(OT.mode==='pending')return OT.type.startsWith('buy')?1:-1;
  const sl=num($('tSl').value),tp=num($('tTp').value),q=qt(S.m);
  if(q&&sl!=null)return sl<q.mid?1:-1;
  if(q&&tp!=null)return tp>q.mid?1:-1;
  return OT.dir;
}
function quickFill(k){
  const m=S.m,d=m.dec,dir=guessDir(),en=ticketEntry(dir),a=S.an?S.an.atr:null;if(en==null)return;
  if(k==='slx'){$('tSl').value='';return}if(k==='tpx'){$('tTp').value='';return}
  if(k==='slsig'){const g=S.sig;if(g&&g.dir){$('tSl').value=g.sl.toFixed(d);OT.dir=g.dir}else if(a)$('tSl').value=(en-dir*1.5*a).toFixed(d);return}
  if(k==='slatr'&&a){$('tSl').value=(en-dir*1.5*a).toFixed(d);return}
  if(k.startsWith('tp')){const sl=num($('tSl').value),r=sl!=null?Math.abs(en-sl):(a?1.5*a:null);if(r==null)return;const dd=sl!=null?(sl<en?1:-1):dir;$('tTp').value=(en+dd*(+k[2])*r).toFixed(d)}
}
function calcLot(){
  const m=S.m,dir=guessDir(),en=ticketEntry(dir),sl=num($('tSl').value),rk=num($('tRisk').value);
  if(en==null||sl==null||rk==null){$('tErr').textContent='Lot hisoblash uchun stop-loss va risk foizini kiriting';return}
  store.set('tRisk',rk);
  const st=accStats(),per=Math.abs(en-sl)*m.cs*conv(m,en),lot=per>0?Math.floor(st.eq*rk/100/per*100)/100:0;
  if(lot<.01){$('tErr').textContent='Bu risk uchun eng kichik lot (0.01) ham katta. Riskni oshiring yoki SL ni yaqinlashtiring.';return}
  $('tVol').value=lot.toFixed(2);$('tErr').textContent='';ticketInfo();
}
function ticketInfo(){
  const el=$('tInfo');if(!el)return;
  const m=S.m,q=qt(m),vol=normVol($('tVol').value),sl=num($('tSl').value),tp=num($('tTp').value),dir=guessDir(),en=ticketEntry(dir);
  if(q){$('tBid').textContent=fmt(q.bid);$('tAsk').textContent=fmt(q.ask)}
  const need=en&&vol?marginFor(m,vol,en):null,st=accStats();
  const lossAt=sl!=null&&en?-Math.abs(en-sl)*vol*m.cs*conv(m,sl):null,winAt=tp!=null&&en?Math.abs(tp-en)*vol*m.cs*conv(m,tp):null;
  el.innerHTML='<div><span>Kerakli marja</span><b>'+(need!=null?usd(need):'—')+'</b></div><div><span>Erkin marja</span><b>'+usd(st.free)+'</b></div>'+
    '<div><span>SL ga tegsa</span><b class="dn">'+(lossAt!=null?usd(lossAt,true):'—')+'</b></div><div><span>TP ga tegsa</span><b class="up">'+(winAt!=null?usd(winAt,true):'—')+'</b></div>'+
    '<div><span>Kapitaldan risk</span><b>'+(lossAt!=null&&st.eq>0?(Math.abs(lossAt)/st.eq*100).toFixed(2)+'%':'—')+'</b></div><div><span>Risk / foyda</span><b>'+(lossAt&&winAt?'1 : '+(winAt/Math.abs(lossAt)).toFixed(2):'—')+'</b></div>';
  $('tErr').textContent='';
}
function submitTicket(dir){
  const m=S.m,vol=$('tVol').value,sl=num($('tSl').value),tp=num($('tTp').value);
  store.set('tVol',normVol(vol)||.1);
  const r=OT.mode==='pending'?placePending(m.id,OT.type,vol,num($('tPx').value),sl,tp):openMarket(m.id,dir,vol,sl,tp);
  if(r)closeDlg('ordDlg');
}

/* ---------- modify SL/TP ---------- */
function openEdit(id){
  const p=ACC.pos.find(x=>x.id===id)||ACC.ord.find(x=>x.id===id);if(!p)return;
  const m=mkById(p.sym),d=m.dec;
  $('editT').textContent='#'+p.id+' · '+m.sym+' '+(p.type?ORD_NAME[p.type]:(p.dir>0?'BUY':'SELL'))+' '+p.vol.toFixed(2);
  $('editBody').innerHTML='<div class="of"><label class="fl">Stop-loss<input id="eSl" inputmode="decimal" value="'+(p.sl?p.sl.toFixed(d):'')+'" placeholder="yoʻq"></label>'+
    '<label class="fl">Take-profit<input id="eTp" inputmode="decimal" value="'+(p.tp?p.tp.toFixed(d):'')+'" placeholder="yoʻq"></label></div>'+
    '<p class="fine">'+(p.type?'Buyurtma narxi: '+fmt(p.price,d):'Ochilish narxi: '+fmt(p.op,d)+(p.cur!=null?' · joriy: '+fmt(p.cur,d):''))+'</p>'+
    '<div class="dbtns"><button class="btn ghost" type="button" data-close>Bekor qilish</button><button class="btn gold" type="button" id="eSave">Saqlash</button></div>';
  $('eSave').onclick=()=>{if(modifyPos(p.id,num($('eSl').value),num($('eTp').value)))closeDlg('editDlg')};
  openDlg('editDlg');
}

/* ---------- account dialog ---------- */
function openAccount(){
  const st=accStats(),pnl=st.eq-ACC.start;
  $('accBody').innerHTML=
    '<div class="accgrid num"><div><span>Kapital</span><b>'+usd(st.eq)+'</b></div><div><span>Balans</span><b>'+usd(st.bal)+'</b></div>'+
    '<div><span>Umumiy natija</span><b class="'+(pnl>=0?'up':'dn')+'">'+usd(pnl,true)+'</b></div><div><span>Leverage</span><b>1:'+ACC.lev+'</b></div></div>'+
    '<div class="irow"><div class="in"><b>Bir bosishda savdo</b><small>Grafikdagi SELL / BUY tugmalari darhol pozitsiya ochadi</small></div><label class="sw2"><input type="checkbox" id="aOne" '+(ACC.oneClick?'checked':'')+' aria-label="Bir bosishda savdo"><i></i></label></div>'+
    '<div class="h3">Demo hisobni yangilash</div>'+
    '<div class="of"><label class="fl">Boshlangʻich balans<select id="aBal">'+[1000,5000,10000,50000,100000].map(v=>'<option value="'+v+'"'+(v===ACC.start?' selected':'')+'>'+usd(v).replace('.00','')+'</option>').join('')+'</select></label>'+
    '<label class="fl">Leverage<select id="aLev">'+LEVS.map(v=>'<option value="'+v+'"'+(v===ACC.lev?' selected':'')+'>1:'+v+'</option>').join('')+'</select></label></div>'+
    '<div class="dbtns" style="justify-content:flex-start"><button class="btn red sm" type="button" id="aReset">Hisobni noldan boshlash</button></div>'+
    '<div class="h3">Haqiqiy brokerni ulash</div>'+
    '<div class="conn"><div class="av"><svg class="ic"><use href="#i-link"/></svg></div><div><b>MetaTrader 4 / 5 hisobi <span class="soon">TEZ ORADA</span></b><p>MT4/MT5 broker hisobini ulash alohida pullik xizmat orqali ishlaydi va hali sozlanmagan. Hozircha barcha savdo demo hisobda.</p></div></div>'+
    '<p class="fine">Demo hisob faqat shu qurilmada saqlanadi. Bu oʻquv vositasi, moliyaviy maslahat emas. <a href="../index.html">Magnate FX tahlil sayti</a></p>';
  $('aOne').onchange=e=>{ACC.oneClick=e.target.checked;accSave();updateOTB()};
  $('aLev').onchange=e=>{
    const v=+e.target.value;
    if(ACC.pos.length){e.target.value=ACC.lev;toast('Leverage ni oʻzgartirish uchun avval pozitsiyalarni yoping','err');return}
    ACC.lev=v;accSave();tradeChanged();toast('Leverage 1:'+v);
  };
  $('aReset').onclick=()=>confirmBox('Demo hisob noldan boshlansinmi? Barcha pozitsiyalar, buyurtmalar va tarix oʻchadi.','Ha, boshlash',()=>{
    const b=+$('aBal').value,l=+$('aLev').value;
    Object.assign(ACC,{bal:b,start:b,lev:l,pos:[],ord:[],hist:[],log:[]});
    logT('Demo hisob yangilandi: '+usd(b)+', 1:'+l);accSave();tradeChanged();closeDlg('accDlg');toast('Demo hisob tayyor: '+usd(b));
  });
}

/* ---------- open trades on the chart ---------- */
function posTitle(p){
  if(p.type)return (p.dir>0?'BUY ':'SELL ')+ORD_NAME[p.type].split(' ')[1].toUpperCase()+' '+p.vol.toFixed(2);
  return (p.dir>0?'BUY ':'SELL ')+p.vol.toFixed(2)+(p.pl!=null?'  '+usd(p.pl,true):'');
}
function renderPosLines(){
  if(!main)return;
  const LS=LightweightCharts.LineStyle,on=IND.pos.on&&S.m&&S.mode==='chart';
  const mine=on?ACC.pos.filter(p=>p.sym===S.m.id).concat(ACC.ord.filter(o=>o.sym===S.m.id)):[];
  const key=mine.map(p=>[p.id,p.type||'',p.op!=null?p.op:p.price,p.sl,p.tp].join(':')).join('|');
  if(key!==posKey){
    for(const l of posLines)main.removePriceLine(l.line);posLines=[];posKey=key;
    for(const p of mine){
      const pr=p.type?p.price:p.op,col=p.dir>0?'#3fd6a0':'#ff7b84';
      posLines.push({p,kind:'e',line:main.createPriceLine({price:pr,color:col,lineWidth:p.type?1:2,lineStyle:p.type?LS.Dashed:LS.Solid,axisLabelVisible:true,title:posTitle(p)})});
      if(p.sl)posLines.push({p,kind:'x',line:main.createPriceLine({price:p.sl,color:'rgba(239,79,89,.8)',lineWidth:1,lineStyle:LS.SparseDotted,axisLabelVisible:true,title:'SL #'+p.id})});
      if(p.tp)posLines.push({p,kind:'x',line:main.createPriceLine({price:p.tp,color:'rgba(31,194,139,.8)',lineWidth:1,lineStyle:LS.SparseDotted,axisLabelVisible:true,title:'TP #'+p.id})});
    }
  }
  for(const x of posLines)if(x.kind==='e'&&!x.p.type)x.line.applyOptions({title:posTitle(x.p)});
}

/* ---------- panel wiring ---------- */
function initTrade(){
  initOTB();tradeChanged();initRobots();
}
function initTradePanels(){
  document.addEventListener('click',e=>{ /* a strategy's open signal becomes a prefilled order */
    const b=e.target.closest('[data-st-order]');if(!b)return;const t=(ST.res[b.dataset.stOrder]||{}).open;if(!t)return;
    openTicket({dir:t.dir,sl:t.tsl!=null?t.tsl:t.sl,tp:t.tp!=null?t.tp:null});
  });
  $('p-trade').addEventListener('click',e=>{
    if(e.target.closest('#newOrd')){openTicket();return}
    if(e.target.closest('#closeAll')){confirmBox('Barcha ochiq pozitsiyalar ('+ACC.pos.length+' ta) bozor narxida yopilsinmi?','Hammasini yopish',()=>{for(const p of ACC.pos.slice())closePos(p.id)});return}
    const a=e.target.closest('[data-act]'),row=e.target.closest('.prow');if(!row)return;
    const id=+row.dataset.id;
    if(a){if(a.dataset.act==='edit')openEdit(id);else if(a.dataset.act==='close')closePos(id);else if(a.dataset.act==='cancel')cancelOrd(id);return}
    const p=ACC.pos.find(x=>x.id===id)||ACC.ord.find(x=>x.id===id);if(p&&(!S.m||p.sym!==S.m.id)){go(p.sym,S.tf.id);if(isPhone())setView('chart')}
  });
  $('p-hist').addEventListener('click',e=>{
    const f=e.target.closest('[data-hper]');if(f){store.set('hper',f.dataset.hper);renderHist();return}
    const r=e.target.closest('[data-h]'),x=r&&ACC.hist.find(h=>h.id===+r.dataset.h);if(x){go(x.sym,S.tf.id);if(isPhone())setView('chart')}
  });
}
