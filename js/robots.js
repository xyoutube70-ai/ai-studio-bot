'use strict';
/* Magnate Trader · AI robots
   A robot watches one market and timeframe, runs one strategy at every candle close and trades the demo account.
   "AI Pilot" first ranks all strategies on that chart and follows the five best. Works while the app is open. */

const ROB=(()=>{const a=store.get('rob',[]);return Array.isArray(a)?a.filter(r=>mkById(r.sym)&&tfById(r.tf)&&(r.st==='ai'||S_BY[r.st])):[]})();
const robSave=()=>store.set('rob',ROB);
const ROB_TF=TFS.filter(t=>t.id!=='1w'),ROB_MAX=8;
const robName=r=>r.st==='ai'?'AI Pilot':S_BY[r.st].name;
const robPos=r=>ACC.pos.filter(p=>p.rb===r.id);
Feed.need.push(()=>ROB.filter(r=>r.on).map(r=>r.sym));

/* ---------- engine ---------- */
let robBusy=false;
async function robTick(){
  if(robBusy||catching)return;robBusy=true;
  try{
    for(const r of ROB){
      if(!r.on)continue;
      const tf=tfById(r.tf),now=Date.now()/1000,bar=Math.floor(now/tf.sec)*tf.sec-tf.sec; /* the candle that closed last */
      if(r.bar>=bar||now-(bar+tf.sec)<3)continue;
      try{await robStep(r,tf,bar);r.err=0}catch(e){r.err=(r.err||0)+1;if(r.err<4)continue}
      r.bar=bar;robSave();
    }
  }finally{robBusy=false;renderRobots();robAwake()}
}
async function robStep(r,tf,bar){
  const m=mkById(r.sym),ai=r.st==='ai',{data}=await loadCandles(m,tf,ai?COUNT:1500);
  if(data[data.length-1].t<=bar){const c=data[data.length-1].c;data.push({t:bar+tf.sec,o:c,h:c,l:c,c,v:0})} /* the new candle has not traded yet */
  prep(m,data[data.length-1].c);
  const C=mkCtx(data,m,tf.sec),n=C.n,late=Date.now()/1000-(bar+tf.sec)>Math.max(90,tf.sec*.5);
  if(ai&&(!r.top||!r.topAt||Date.now()-r.topAt>Math.min(864e5,tf.sec*60e3))){r.note='AI strategiyalarni sinayapti…';renderRobots();const L=await rankOnce(m,tf.sec,data);r.top=L.filter(x=>x.grade>=56&&x.st.n>=12&&x.st.net>0).sort((a,b)=>b.grade-a.grade).slice(0,5).map(x=>x.id);r.topAt=Date.now()}
  const ids=ai?r.top:[r.st];r.note=ai&&!ids.length?'Bu grafikda ishonchli strategiya topilmadi, kutyapti':'';
  const E={};for(const id of new Set(ids.concat(robPos(r).map(p=>p.st))))E[id]=evaluate(C,id);
  for(const p of robPos(r)){ /* follow the strategy's own exit and trailing stop */
    const e=E[p.st];if(!e||e.na)continue;
    if(!e.open||e.open.dir!==p.dir){const l=e.trades[e.trades.length-1];if(l&&l.dir===p.dir&&l.xi>=n-2&&['opp','rule','trail'].includes(l.why))closePos(p.id,'robot')}
    else if(e.open.tsl!=null&&(p.sl==null||(e.open.tsl-p.sl)*p.dir>0))p.sl=e.open.tsl;
  }
  if(late||robPos(r).length)return;
  for(const id of ids){
    const e=E[id];if(!e||e.na)continue;const s=e.R.sig.filter(x=>x.i===n-2).pop();if(!s)continue;
    const q=qt(m)||quoteOf(m,C.c[n-1]),en=s.dir>0?q.ask:q.bid,risk=(en-s.sl)*s.dir;if(!(risk>.2*C.a(n-2)))continue;
    const lot=Math.floor(accStats().eq*r.risk/100/(risk*m.cs*conv(m,en))*100)/100;
    if(lot<.01){r.note='1 ta signal oʻtkazildi: '+r.risk+'% risk uchun 0.01 lot ham katta';logT('Robot '+robName(r)+': '+m.sym+' lot juda kichik, savdo ochilmadi');return}
    openMarket(r.sym,s.dir,lot,s.sl,s.tp!=null?s.tp:s.rr?en+s.dir*s.rr*risk:null,'robot '+robName(r)+(ai?' → '+S_BY[id].name:''),{rb:r.id,st:id});return;
  }
}
/* rank every strategy once, in its own worker (or here, when workers are not available) */
const rankOnce=(m,sec,d)=>new Promise(ok=>{
  const L=[],here=async()=>{const C=mkCtx(d,m,sec);for(const x of SINFO){await wait(0);const r=evaluate(C,x.id);if(!r.na)L.push(r)}ok(L)};let w;
  try{w=new Worker(BASE+'js/worker.js'+VER)}catch(e){here();return}
  w.onmessage=e=>{for(const x of e.data.rows||[])if(!x.na)L.push(x);if(e.data.done){w.terminate();ok(L)}};w.onerror=()=>{w.terminate();L.length=0;here()};
  w.postMessage({tok:1,sec,d,m:{id:m.id,cat:m.cat,dec:m.dec,spr:m.spr}});
});
/* robots stop when the screen locks, so keep it on while one is running */
let wake=null;
async function robAwake(){
  const need=ROB.some(r=>r.on)&&!document.hidden;
  if(need&&!wake&&navigator.wakeLock)try{wake=await navigator.wakeLock.request('screen');wake.addEventListener('release',()=>{wake=null})}catch(e){}
  else if(!need&&wake){wake.release();wake=null}
}

/* ---------- panel ---------- */
function robAdd(x){
  if(ROB.length>=ROB_MAX){toast('Koʻpi bilan '+ROB_MAX+' ta robot. Avval birini oʻchiring.','err');return null}
  if(ROB.some(r=>r.st===x.st&&r.sym===x.sym&&r.tf===x.tf)){toast('Bunday robot allaqachon bor','err');return null}
  const tf=tfById(x.tf),r=Object.assign({id:Date.now().toString(36),on:true,risk:1,born:Date.now(),bar:Math.floor(Date.now()/1000/tf.sec)*tf.sec-tf.sec},x);
  if(r.st==='ai')r.bar-=tf.sec; /* rank right away */
  ROB.push(r);robSave();logT('Robot ishga tushdi: '+robName(r)+' · '+mkById(r.sym).sym+' '+tf.label);renderRobots();
  toast('Robot ishga tushdi: '+robName(r)+' · '+mkById(r.sym).sym+' '+tf.label,'up');Feed.tick();robTick();return r;
}
const nextBar=r=>{const s=tfById(r.tf).sec;return clock((Math.floor(Date.now()/1000/s)+1)*s*1000).slice(0,5)};
function robCard(r){
  const m=mkById(r.sym),H=ACC.hist.filter(h=>h.rb===r.id),net=H.reduce((s,h)=>s+h.pl,0),w=H.filter(h=>h.pl>0).length,P=robPos(r),fl=P.reduce((s,p)=>s+(p.pl||0),0);
  const st=!r.on?'Toʻxtatilgan':P.length?SIDE(P[0].dir)+' '+P[0].vol.toFixed(2)+' ochiq, '+usd(fl,true)+(r.st==='ai'&&S_BY[P[0].st]?' · '+S_BY[P[0].st].name:''):r.note||'Kuzatmoqda, keyingi sham '+nextBar(r);
  return '<article class="rcard'+(r.on?'':' off')+'"><header><button type="button" class="shead" data-rob-go="'+r.id+'">'+(r.st==='ai'?'<span class="av gold"><svg class="ic"><use href="#i-ai"/></svg></span>':thumb(S_BY[r.st].pic))+'<span class="sn1"><b>'+esc(robName(r))+'</b><small>'+esc(m.sym)+' · '+tfById(r.tf).label+' · risk '+r.risk+'%</small></span></button>'+
    '<label class="sw2"><input type="checkbox" data-rob-on="'+r.id+'"'+(r.on?' checked':'')+' aria-label="'+esc(robName(r))+' robotini yoqish"><i></i></label></header>'+
    '<p class="sstate '+(P.length?(fl>=0?'up':'dn'):'mute')+'">'+esc(st)+'</p>'+
    '<div class="sstat"><span>'+(H.length?H.length+' savdo · '+Math.round(w/H.length*100)+'% yutuq':'Hali savdo yopmagan')+'</span>'+(H.length?'<b class="num '+(net>=0?'up':'dn')+'">'+usd(net,true)+'</b>':'')+'<button type="button" class="ib" data-rob-del="'+r.id+'" aria-label="Robotni oʻchirish"><svg class="ic sm"><use href="#i-trash"/></svg></button></div>'+
    (r.st==='ai'&&r.top&&r.top.length?'<p class="slast">Hozir tanlagani: '+r.top.slice(0,3).map(id=>esc(S_BY[id].name)).join(', ')+'</p>':'')+'</article>';
}
const ROB_START=[{st:'ai',sym:'XAUUSD',tf:'15m'},{st:'london',sym:'XAUUSD',tf:'15m'},{st:'st',sym:'US100',tf:'1h'}];
function renderRobots(){
  const el=$('p-rob');if(!el||el.hidden)return;const keep=el.scrollTop;
  let h='<div class="stw"><button type="button" class="btn gold" data-open="robDlg"><svg class="ic"><use href="#i-robot"/></svg>Yangi robot</button>';
  if(ROB.length)h+=ROB.map(robCard).join('');
  else h+='<p class="empty">Robot strategiyani oʻzi kuzatadi va demo hisobda savdo ochadi. Boshlash uchun birini tanlang:</p><div class="slist">'+ROB_START.map((x,i)=>'<div class="srow"><button type="button" class="smain" data-rob-start="'+i+'">'+(x.st==='ai'?'<span class="av gold"><svg class="ic"><use href="#i-ai"/></svg></span>':thumb(S_BY[x.st].pic))+'<span class="sn1"><b>'+esc(robName(x))+'</b><small>'+mkById(x.sym).name+' · '+tfById(x.tf).label+' · risk 1%'+(x.st==='ai'?' · strategiyani AI tanlaydi':'')+'</small></span><span class="sres"><svg class="ic"><use href="#i-plus"/></svg></span></button></div>').join('')+'</div>';
  el.innerHTML=h+'<p class="fine">Robotlar ilova ochiq turganda ishlaydi, shuning uchun robot yoqilganda ekran oʻchmaydi. Ilova yopilsa, yangi savdo ochilmaydi, ochiq savdolarning stop va maqsadi keyingi ochilishda hisoblanadi. Barcha savdo demo hisobda.</p></div>';
  el.scrollTop=keep;
}
function openRobot(pre){
  pre=pre||{};const st=pre.st||(ST.sel||'ai'),cur=S.m&&S.m.hl?S.m.id:'XAUUSD',o=(v,l,s)=>'<option value="'+esc(v)+'"'+(v===s?' selected':'')+'>'+esc(l)+'</option>';
  const mk=[...new Set([cur].concat(favs(),CURATED.map(m=>m.id)))].map(mkById).filter(m=>m&&m.hl);
  $('robBody').innerHTML='<form id="robF" class="of"><label class="fl full">Strategiya<select id="rSt">'+o('ai','AI Pilot — eng yaxshi strategiyani AI tanlaydi',st)+SCATS.slice(1).map(([k,l])=>'<optgroup label="'+l+'">'+SINFO.filter(x=>x.cat===k).map(x=>o(x.id,x.name,st)).join('')+'</optgroup>').join('')+'</select></label>'+
    '<label class="fl">Bozor<select id="rSym">'+mk.map(m=>o(m.id,m.sym+' · '+m.name,cur)).join('')+'</select></label><label class="fl">Taymfreym<select id="rTf">'+ROB_TF.map(t=>o(t.id,t.label,S.tf&&S.tf.id!=='1w'?S.tf.id:'15m')).join('')+'</select></label>'+
    '<label class="fl full">Har savdodagi risk<select id="rRk">'+[.5,1,2,3].map(v=>o(String(v),v+'% kapital','1')).join('')+'</select></label><p class="fine full" id="rHint"></p><button class="btn gold full" type="submit">Robotni ishga tushirish</button></form>';
  const hint=()=>{const id=$('rSt').value,x=S_BY[id],r=ST.rank[id],same=S.m&&S.m.id===$('rSym').value&&S.tf.id===$('rTf').value;$('rHint').textContent=id==='ai'?'AI Pilot 61 ta strategiyani shu grafikda sinaydi va eng yaxshi 5 tasining signallarini savdo qiladi. Tanlov muntazam yangilanadi.':x.d+(same&&r&&!r.na?' Shu grafikda: '+r.st.n+' savdo, '+sn(r.st.net,1)+'R, ball '+r.grade+'.':'')+' Tavsiya: '+x.tfs.map(t=>tfById(t).label).join(', ')+'.'};
  $('robF').onchange=hint;hint();
  $('robF').onsubmit=e=>{e.preventDefault();if(robAdd({st:$('rSt').value,sym:$('rSym').value,tf:$('rTf').value,risk:+$('rRk').value})){closeDlg('robDlg');if(isPhone()){store.set('v.ai','rob');setView('ai')}else selTab('side','rob')}};
}
function initRobots(){
  document.addEventListener('click',e=>{
    const f=s=>e.target.closest('['+s+']');let b;
    if(b=f('data-st-bot')){const d=$('robDlg');openRobot({st:b.dataset.stBot});if(!d.open)d.showModal();return}
    if(b=f('data-rob-start')){robAdd(Object.assign({risk:1},ROB_START[+b.dataset.robStart]));return}
    if(b=f('data-rob-del')){const r=ROB.find(x=>x.id===b.dataset.robDel);if(r)confirmBox('«'+robName(r)+'» roboti oʻchirilsinmi? Ochiq savdosi demo hisobda qoladi.','Oʻchirish',()=>{ROB.splice(ROB.indexOf(r),1);robSave();renderRobots()});return}
    if(b=f('data-rob-go')){const r=ROB.find(x=>x.id===b.dataset.robGo);if(!r)return;const id=r.st==='ai'?(r.top||[])[0]:r.st;if(id&&!ST.on.includes(id)){if(ST.on.length>=ST_MAX)ST.on.shift();ST.on.push(id);store.set('strats',ST.on)}if(id)ST.sel=id;go(r.sym,r.tf);if(isPhone())setView('chart')}
  });
  document.addEventListener('change',e=>{const id=e.target.dataset&&e.target.dataset.robOn;if(!id)return;const r=ROB.find(x=>x.id===id);if(!r)return;r.on=e.target.checked;if(r.on){const s=tfById(r.tf).sec;r.bar=Math.floor(Date.now()/1000/s)*s-s}robSave();renderRobots();toast(robName(r)+(r.on?' yoqildi':' toʻxtatildi'))});
  setInterval(robTick,5000);robTick();
}
