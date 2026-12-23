'use strict';
/* Magnate FX · analysis agents
   Six rule-based agents read the same chart data from different angles; a chief agent combines them.
   The deep AI write-up is handed to Claude with every number the agents used. */

const AG_IC={trend:'i-up',smc:'i-blocks',mom:'i-pulse',mtf:'i-layers',risk:'i-shield',bt:'i-flask',chief:'i-crown'};
function agentOf(key,name,role,s,R){
  const v=s>.15?['BUY','up']:s<-.15?['SELL','dn']:['NEYTRAL','mute'];
  return{key,name,role,s,R,tag:v[0],tagCls:v[1],conf:Math.round(Math.abs(s)*100)};
}
function agentsRun(){
  const an=S.an,A=S.A,I=A.I,j=an.j,price=an.price,a=an.atr,out=[];
  /* 1 · trend */
  {
    let s=0;const R=[];
    if(an.e200!=null){s+=.35*sgn(price-an.e200);R.push(price>an.e200?'Narx EMA200 dan yuqorida — asosiy trend yuqoriga':'Narx EMA200 dan pastda — asosiy trend pastga')}
    if(an.e20!=null&&an.e50!=null){
      s+=.25*sgn(an.e20-an.e50);if(an.e200!=null)s+=.15*sgn(an.e50-an.e200);
      const up=an.e20>an.e50&&(an.e200==null||an.e50>an.e200),dn=an.e20<an.e50&&(an.e200==null||an.e50<an.e200);
      R.push(up?'EMA 20 > 50 > 200 — trend tartibli, yuqoriga':dn?'EMA 20 < 50 < 200 — trend tartibli, pastga':'EMA lar aralashgan — trend aniq emas');
    }
    const sd=I.st.dir[j];if(sd){s+=.25*sd;R.push('Supertrend '+(sd>0?'yuqoriga':'pastga')+' ('+fmt(I.st.line[j])+')')}
    let f=1;const ax=an.adx;
    if(ax!=null){f=.5+.5*clamp((ax-15)/20,0,1);R.push('ADX '+ax.toFixed(0)+(ax>=25?' — trend kuchli':ax<18?' — trend zaif, bozor yonbosh':' — trend oʻrtacha'))}
    out.push(agentOf('trend','Trend agenti','EMA · Supertrend · ADX',clamp(s*f,-1,1),R));
  }
  /* 2 · smart money */
  {
    let s=0;const R=[],ev=an.ev;
    if(ev){const age=j-ev.bi,w=age<=20?1:age<=60?.6:.3;s+=.4*ev.dir*w;R.push('Soʻnggi struktura: '+ev.type+' '+(ev.dir>0?'yuqoriga':'pastga')+' ('+(age?age+' sham oldin':'hozir')+', '+fmt(ev.p)+')')}
    if(an.pos!=null){s+=an.pos<.5?.15:-.15;R.push((an.pos<.5?'Narx diskont zonasida':'Narx premium zonasida')+' (diapazonning '+Math.round(an.pos*100)+'% qismida)')}
    const near=dir=>activeZones(dir).filter(z=>dir>0?(z.top<=price&&price-z.top<1.5*a):(z.bot>=price&&z.bot-price<1.5*a)).sort((x,y)=>dir>0?y.top-x.top:x.bot-y.bot)[0];
    const inside=dir=>activeZones(dir).find(z=>price>=z.bot&&price<=z.top);
    const dz=near(1),sz=near(-1),iz=inside(1),is=inside(-1);
    if(iz){s+=.2;R.push('Narx talab zonasi ichida ('+iz.kind+' '+fmt(iz.bot)+'–'+fmt(iz.top)+')')}else if(dz){s+=.15;R.push('Pastda yaqin talab zonasi: '+dz.kind+' '+fmt(dz.bot)+'–'+fmt(dz.top))}
    if(is){s-=.2;R.push('Narx taklif zonasi ichida ('+is.kind+' '+fmt(is.bot)+'–'+fmt(is.top)+')')}else if(sz){s-=.15;R.push('Yuqorida yaqin taklif zonasi: '+sz.kind+' '+fmt(sz.bot)+'–'+fmt(sz.top))}
    const hi=A.st.lastSH[j-1],lo=A.st.lastSL[j-1];
    for(let k=j;k>=Math.max(1,j-2);k--){
      if(hi!=null&&I.h[k]>hi&&I.c[k]<hi){s-=.3;R.push('Yuqoridagi likvidlik olib ketildi (sweep) — pastga qaytish ehtimoli');break}
      if(lo!=null&&I.l[k]<lo&&I.c[k]>lo){s+=.3;R.push('Pastdagi likvidlik olib ketildi (sweep) — yuqoriga qaytish ehtimoli');break}
    }
    const lq=an.liq;
    if(lq.above)R.push('Yuqorida teng choʻqqilar — likvidlik: '+fmt(lq.above.p));
    if(lq.below)R.push('Pastda teng tublar — likvidlik: '+fmt(lq.below.p));
    out.push(agentOf('smc','SMC agenti','Struktura · OB · FVG · likvidlik',clamp(s,-1,1),R));
  }
  /* 3 · momentum */
  {
    let s=0;const R=[],r=an.rsi;
    if(r!=null){let v=clamp((r-50)/25,-1,1);if(r>75)v=.1;if(r<25)v=-.1;s+=.4*v;
      R.push('RSI '+r.toFixed(0)+(r>=70?' — haddan tashqari sotib olingan':r<=30?' — haddan tashqari sotilgan':r>=55?' — xaridorlar ustun':r<=45?' — sotuvchilar ustun':' — neytral'))}
    const h0=I.macd.hist[j],h1=I.macd.hist[j-1];
    if(h0!=null){s+=.3*sgn(h0);if(h1!=null)s+=.05*sgn(h0-h1);R.push('MACD gistogrammasi '+(h0>0?'musbat':'manfiy')+(h1!=null?(Math.abs(h0)>Math.abs(h1)?', kuchaymoqda':', susaymoqda'):''))}
    const k=I.sto.k[j],d=I.sto.d[j];
    if(k!=null&&d!=null){s+=.25*sgn(k-d)*(k>80||k<20?.5:1);R.push('Stoxastik '+k.toFixed(0)+' / '+d.toFixed(0)+(k>d?' — K D dan yuqorida':' — K D dan pastda')+(k>80?', yuqori zona':k<20?', past zona':''))}
    out.push(agentOf('mom','Momentum agenti','RSI · MACD · Stoxastik',clamp(s,-1,1),R));
  }
  /* 4 · higher timeframes */
  {
    const hv=higherTFs().filter(t=>S.mtf[t.id]&&S.mtf[t.id].v!=null),R=[];let s=0;
    if(hv.length){
      s=hv.reduce((x,t)=>x+S.mtf[t.id].v,0)/hv.length;
      R.push(hv.map(t=>t.label+' '+arrow(S.mtf[t.id].v)).join('  ·  '));
      const agree=hv.filter(t=>sgn(S.mtf[t.id].v)===sgn(s)&&sgn(s)!==0).length;
      R.push(agree+' / '+hv.length+' katta taymfreym bir yoʻnalishda');
    }else R.push(higherTFs().length?'Katta taymfreymlar yuklanmoqda…':'Bu eng katta taymfreym — tekshiradigan yuqori TF yoʻq');
    out.push(agentOf('mtf','Taymfreym agenti','Katta taymfreymlar trendi',clamp(s,-1,1),R));
  }
  /* 5 · risk */
  {
    const R=[],arr=I.atr.slice(-120).filter(v=>v!=null),avg=arr.reduce((x,y)=>x+y,0)/(arr.length||1),ratio=avg?a/avg:1;
    const lvl=ratio>1.4?'YUQORI':ratio<.75?'PAST':'OʻRTACHA';
    R.push('Volatillik '+lvl.toLowerCase()+': ATR '+fmt(a)+' (odatdagidan '+Math.round(ratio*100)+'%)');
    const bw=I.bb.w[j],ws=I.bb.w.slice(-120).filter(v=>v!=null).sort((x,y)=>x-y);
    if(bw!=null&&ws.length>30){const rk=ws.findIndex(v=>v>=bw)/ws.length;if(rk<.15)R.push('Bollinger siqilgan — kuchli harakat oldidan boʻlishi mumkin');else if(rk>.85)R.push('Bollinger keng ochilgan — harakat allaqachon katta')}
    const g=S.sig,dist=g&&g.dir?g.risk:1.5*a,st=accStats(),m=S.m,per=dist*m.cs*conv(m,price),lot=per>0?Math.floor(st.eq*.01/per*100)/100:0;
    R.push('Stop-loss masofasi: '+fmt(dist)+' ('+(dist/price*100).toFixed(2)+'%)');
    R.push(lot>=.01?'1% risk uchun lot: '+lot.toFixed(2)+' (demo kapital '+usd(st.eq)+')':'1% risk uchun 0.01 lot ham katta — kapital yoki SL ni oʻzgartiring');
    if(marketClosed(m))R.push('Real bozor hozir yopiq — narx 24/7 bozordan, ochilishda farq boʻlishi mumkin');
    out.push(Object.assign(agentOf('risk','Risk menejeri','Volatillik · stop · lot hajmi',0,R),{tag:'RISK '+lvl,tagCls:ratio>1.4?'dn':ratio<.75?'up':'gold',lot,lvl}));
  }
  /* 6 · backtest reviewer */
  {
    const b=S.bt,R=[];let tag='—',cls='mute',rel=1;
    if(b&&b.n){
      const pf=b.pf===Infinity?99:b.pf;
      R.push('«'+PRE_NAME[S.p.preset]+'»: '+b.n+' savdo, '+Math.round(b.wr*100)+'% yutuq, PF '+(b.pf===Infinity?'∞':b.pf.toFixed(2)));
      R.push('Natija '+(b.net>0?'+':'')+b.net.toFixed(1)+'R, eng katta pasayish −'+b.dd.toFixed(1)+'R ('+b.bars+' sham)');
      if(b.n<12){tag='MAʼLUMOT KAM';rel=.85;R.push('Savdolar soni kam — xulosaga ishonch past')}
      else if(pf>=1.3){tag='ISHONCHLI';cls='up'}
      else if(pf>=1){tag='OʻRTACHA';cls='gold';rel=.9}
      else{tag='ZARARLI';cls='dn';rel=.6;R.push('Diqqat: bu strategiya shu grafikda soʻnggi davrda zarar koʻrsatgan')}
    }else{R.push('Bu sozlamalar bilan tarixda savdo topilmadi');rel=.85}
    out.push(Object.assign(agentOf('bt','Tekshiruvchi agent','Strategiyani tarixda sinash',0,R),{tag,tagCls:cls,rel}));
  }
  const vote=out.slice(0,4),buy=vote.filter(x=>x.s>.15).length,sell=vote.filter(x=>x.s<-.15).length;
  const conf=Math.round(clamp(Math.abs(an.score)*out[5].rel*(out[4].lvl==='YUQORI'?.85:1),0,100));
  return{list:out,chief:{dir:S.sig?S.sig.dir:0,score:an.score,conf,buy,sell,neu:vote.length-buy-sell,lot:out[4].lot}};
}
function marketClosed(m){
  if(!m||m.cat==='crypto')return false;
  const n=new Date(),d=n.getUTCDay(),h=n.getUTCHours();
  return d===6||(d===5&&h>=21)||(d===0&&h<22);
}
function ring(v,col){
  const C=2*Math.PI*24;
  return '<div class="ring" title="Ishonch darajasi"><div class="rg"><svg viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="24" fill="none" stroke="#2a303c" stroke-width="6"/><circle cx="28" cy="28" r="24" fill="none" stroke="'+col+'" stroke-width="6" stroke-linecap="round" stroke-dasharray="'+(C*v/100).toFixed(1)+' '+C.toFixed(1)+'"/></svg><b class="num">'+v+'</b></div><small>ishonch</small></div>';
}
const lr=(k,v,cls)=>'<div class="lr"><span>'+k+'</span><b class="num '+(cls||'')+'">'+v+'</b></div>';
function tvNote(){return '<div class="aiw"><p class="empty">Bu bozor TradingView grafigida koʻrsatilmoqda. Magnate tahlili, AI agentlar va demo savdo jonli maʼlumotimiz bor bozorlarda ishlaydi: oltin, forex (EUR, GBP, JPY), neft, indekslar, aksiyalar va kripto.</p></div>'}
function renderAI(){
  const el=$('p-ai');
  if(S.mode==='tv'){el.innerHTML=tvNote();S.ag=null;return}
  if(!S.an||!S.sig){el.innerHTML='<p class="empty">Agentlar tahlil qilmoqda…</p>';return}
  const r=agentsRun();S.ag=r;const c=r.chief,g=S.sig,m=S.m,sub=esc(m.sym)+' · '+S.tf.label;
  const col=c.dir>0?UP:c.dir<0?DN:'#8b93a5';
  const vb=c.buy+c.sell+c.neu||1;
  let h='<div class="aiw"><div class="chief"><div class="ah"><div class="av"><svg class="ic"><use href="#'+AG_IC.chief+'"/></svg></div><div class="an"><b>Bosh agent</b><small>6 agent xulosasi · '+sub+'</small></div></div>'+
    '<div class="dec"><div><div class="big '+(c.dir>0?'up':c.dir<0?'dn':'mute')+'">'+(c.dir>0?'BUY':c.dir<0?'SELL':'KUTISH')+'</div><div class="sub">'+(c.dir>0?'Sotib olish ustun':c.dir<0?'Sotish ustun':'Aniq signal yoʻq — kuzatamiz')+' · baho '+(c.score>0?'+':'')+c.score.toFixed(0)+'/100</div></div>'+ring(c.conf,col)+'</div>'+
    '<div class="votes" aria-hidden="true"><i style="width:'+(c.buy/vb*100)+'%;background:var(--up)"></i><i style="width:'+(c.neu/vb*100)+'%;background:#3a404d"></i><i style="width:'+(c.sell/vb*100)+'%;background:var(--dn)"></i></div>'+
    '<div class="vlab"><span class="up">BUY: '+c.buy+'</span><span>Neytral: '+c.neu+'</span><span class="dn">SELL: '+c.sell+'</span></div>';
  if(g.dir){
    h+='<div class="plan">'+lr('Kirish (hozirgi narx)',fmt(g.entry))+(g.lim!=null?lr('Yoki limit ('+g.limKind+' zonasi)',fmt(g.lim),'mute'):'')+lr('Stop-loss ('+g.slKind+')',fmt(g.sl),'dn')+
      lr('TP1 · 1R',fmt(g.tp[0]),'up')+lr('TP2 · 2R',fmt(g.tp[1]),'up')+lr('TP3 · 3R',fmt(g.tp[2]),'up')+(c.lot>=.01?lr('Lot (1% risk, demo)',c.lot.toFixed(2)):'')+'</div>'+
      '<p class="rr">Risk '+fmt(g.risk)+' ('+(g.risk/S.an.atr).toFixed(1)+'×ATR) · Risk/foyda 1:1 · 1:2 · 1:3</p>';
  }else{
    h+='<div class="plan">'+lr('Narx shundan yuqorida yopilsa — BUY ehtimoli',fmt(g.up),'up')+lr('Narx shundan pastda yopilsa — SELL ehtimoli',fmt(g.dn),'dn')+'</div>'+
      '<p class="rr">Signal uchun baho kamida ±'+S.p.thr+' boʻlishi kerak («'+esc(PRE_NAME[S.p.preset])+'» sozlamasi).</p>';
  }
  h+='<div class="abtns">'+(g.dir?'<button class="btn gold wide" type="button" id="aiOrder"><svg class="ic"><use href="#i-bolt"/></svg>Signal boʻyicha demo buyurtma</button>':'')+
    '<a class="btn" id="aiClaude" href="'+esc(claudeUrl(r))+'" target="_blank" rel="noopener"><svg class="ic"><use href="#i-ai"/></svg>Claude AI tahlili</a>'+
    '<button class="btn" type="button" id="aiTg"><svg class="ic"><use href="#i-tg"/></svg>Telegram uchun</button></div>'+
    '<textarea class="cp" id="aiBox" hidden readonly aria-label="Telegram matni"></textarea></div>';
  for(const a of r.list){
    const bar=a.key==='risk'||a.key==='bt'?'':'<div class="cbar"><i style="width:'+Math.max(4,a.conf)+'%;background:'+(a.s>.15?UP:a.s<-.15?DN:'#5f6779')+'"></i></div>';
    h+='<div class="card"><div class="ah"><div class="av"><svg class="ic"><use href="#'+AG_IC[a.key]+'"/></svg></div><div class="an"><b>'+a.name+'</b><small>'+a.role+'</small></div>'+
      '<span class="pill '+a.tagCls+'">'+a.tag+(a.key!=='risk'&&a.key!=='bt'&&a.tag!=='NEYTRAL'?' '+a.conf+'%':'')+'</span></div>'+bar+
      '<ul class="why">'+a.R.map(t=>'<li class="'+(a.key==='risk'||a.key==='bt'?'':a.s>.15?'p':a.s<-.15?'n':'')+'">'+esc(t)+'</li>').join('')+'</ul></div>';
  }
  h+='<p class="ainote">Agentlar qoidalar (algoritm) asosida ishlaydi va har 5 soniyada qayta hisoblanadi. Toʻliq AI xulosa uchun «Claude AI tahlili» tugmasi barcha raqamlarni Claude ga yuboradi. Bu moliyaviy maslahat emas — riskni oʻzingiz boshqaring.</p></div>';
  const keepScroll=el.scrollTop;el.innerHTML=h;el.scrollTop=keepScroll;
  const ob=$('aiOrder');if(ob)ob.onclick=()=>openTicket({dir:g.dir,sl:g.sl,tp:g.tp[1],vol:c.lot>=.01?c.lot:.01});
  $('aiTg').onclick=()=>copyText(tgText(),$('aiTg'),$('aiBox'));
}
function tgText(){
  const g=S.sig,an=S.an,m=S.m,tf=S.tf.label,L=[];
  const base=location.origin+location.pathname;
  const link=base+'#'+m.id+'-'+S.tf.id;
  if(g.dir){
    L.push('🎩 Magnate FX · '+m.sym+' · '+tf,'',(g.dir>0?'🟢 BUY':'🔴 SELL')+' — '+fmt(g.entry));
    if(g.lim!=null)L.push('↪️ Limit: '+fmt(g.lim)+' ('+g.limKind+')');
    L.push('⛔ SL: '+fmt(g.sl),'🎯 TP1: '+fmt(g.tp[0]),'🎯 TP2: '+fmt(g.tp[1]),'🎯 TP3: '+fmt(g.tp[2]),'','📊 Signal kuchi: '+Math.round(Math.abs(an.score))+'/100');
  }else{
    L.push('🎩 Magnate FX · '+m.sym+' · '+tf,'','⏳ Hozircha kutamiz','⬆️ '+fmt(g.up)+' dan yuqorida yopilsa — BUY','⬇️ '+fmt(g.dn)+' dan pastda yopilsa — SELL');
  }
  if(S.ag){const c=S.ag.chief;L.push('🤖 Agentlar: BUY '+c.buy+' · SELL '+c.sell+' · neytral '+c.neu)}
  const hv=higherTFs().filter(t=>S.mtf[t.id]&&S.mtf[t.id].v!=null);
  L.push('🧭 Trend: '+(an.e200!=null?(an.price>an.e200?'yuqoriga':'pastga'):'—')+(hv.length?' · '+hv.map(t=>t.label+' '+arrow(S.mtf[t.id].v)).join(' '):'')+(an.rsi!=null?' · RSI '+an.rsi.toFixed(0):''));
  L.push('','⚠️ Moliyaviy maslahat emas. Riskni boshqaring.','🔗 '+link);
  return L.join('\n');
}
async function copyText(t,btn,box){
  const old=btn.innerHTML;
  try{await navigator.clipboard.writeText(t);btn.textContent='Nusxa olindi ✓'}
  catch(e){
    if(box){box.hidden=false;box.value=t;box.focus();box.select()}
    let ok=false;try{ok=document.execCommand('copy')}catch(_){}
    if(ok&&box)box.hidden=true;
    btn.textContent=ok?'Nusxa olindi ✓':'Matnni belgilab nusxa oling';
  }
  setTimeout(()=>{btn.innerHTML=old},2200);
}
function claudeUrl(r){
  const an=S.an,g=S.sig,m=S.m;if(!an)return 'https://claude.ai/new';
  const hv=MTF_IDS.map(tfById).filter(t=>S.mtf[t.id]&&S.mtf[t.id].v!=null).map(t=>t.label+' '+arrow(S.mtf[t.id].v)).join(', ');
  const zs=activeZones(1).concat(activeZones(-1)).slice(-4).map(z=>z.kind+(z.dir>0?' talab ':' taklif ')+fmt(z.bot)+'–'+fmt(z.top)).join('; ');
  const ag=r?r.list.map(a=>'- '+a.name+' ['+a.tag+']: '+a.R.join('; ')).join('\n'):'';
  const p=['Sen tajribali treyder-tahlilchisan. '+m.name+' ('+m.sym+') uchun '+S.tf.label+' taymfreymda qisqa va aniq texnik tahlil yoz, oʻzbek tilida (lotin yozuvi): trend, struktura (BOS/CHoCH), muhim darajalar, yuqoriga va pastga ssenariylar, risklar. Quyidagi agentlar xulosasini tanqidiy tekshir, oxirida savdo rejasi (kirish, SL, TP) ber va bu moliyaviy maslahat emasligini eslat.',
    '','Maʼlumotlar (Magnate FX, '+new Date().toISOString().slice(0,16).replace('T',' ')+' UTC, manba: '+S.srcFull+'):',
    '- Narx: '+fmt(an.price)+'; EMA20/50/200: '+fmt(an.e20)+' / '+fmt(an.e50)+' / '+fmt(an.e200),
    '- RSI14: '+(an.rsi!=null?an.rsi.toFixed(1):'—')+'; MACD: '+(an.ml!=null?an.ml.toFixed(4):'—')+' (gist. '+(an.mh!=null?an.mh.toFixed(4):'—')+'); ATR14: '+fmt(an.atr)+'; ADX: '+(an.adx!=null?an.adx.toFixed(1):'—'),
    '- Soʻnggi struktura: '+(an.ev?an.ev.type+' '+(an.ev.dir>0?'yuqoriga':'pastga')+' '+fmt(an.ev.p):'yoʻq')+'; swing diapazon '+fmt(an.lo)+' – '+fmt(an.hi),
    '- Qarshilik: '+(an.lv.above.map(x=>fmt(x.p)).join(', ')||'—')+'; qoʻllab-quvvatlash: '+(an.lv.below.map(x=>fmt(x.p)).join(', ')||'—'),
    '- Faol SMC zonalar: '+(zs||'—')+'; taymfreymlar: '+(hv||'—'),
    '- Avtomatik baho: '+an.score.toFixed(0)+'/100 '+(g.dir?(g.dir>0?'BUY':'SELL')+', kirish '+fmt(g.entry)+', SL '+fmt(g.sl)+', TP '+g.tp.map(x=>fmt(x)).join(' / '):'neytral'),
    '','Agentlar:',ag].join('\n');
  return 'https://claude.ai/new?q='+encodeURIComponent(p.slice(0,6000));
}

/* ---------- analysis tab ---------- */
function cbar(label,v){
  if(v==null)return '<div class="cb"><span>'+label+'</span><div class="bar"></div><b class="mute">—</b></div>';
  const w=Math.abs(v)*50,left=v>=0?50:50-w,col=v>0.05?UP:v<-0.05?DN:'#8b93a5';
  return '<div class="cb"><span>'+label+'</span><div class="bar"><i style="left:'+left+'%;width:'+w+'%;background:'+col+'"></i></div><b class="num" style="color:'+col+'">'+(v>0?'+':'')+v.toFixed(2)+'</b></div>';
}
function renderAnalysis(){
  const el=$('p-ana');
  if(S.mode==='tv'){el.innerHTML=tvNote();return}
  const an=S.an;if(!an){el.innerHTML='<p class="empty">Tahlil tayyorlanmoqda…</p>';return}
  const [vt,vc]=verdict(an.score);
  const kv=(k,v)=>'<div><span>'+k+'</span><b class="num">'+v+'</b></div>';
  const mtf=MTF_IDS.map(id=>{const t=tfById(id),x=S.mtf[id],v=x?x.v:null;
    return '<div class="'+(id===S.tf.id?'cur':'')+'"><b class="'+(v==null?'mute':v>0.25?'up':v<-0.25?'dn':'mute')+'">'+(x===undefined?'…':arrow(v))+'</b>'+t.label+'</div>'}).join('');
  const row=(k,v,cls)=>'<div class="lr"><span>'+k+'</span><b class="num '+(cls||'')+'">'+fmt(v)+'</b></div>';
  const lv=an.lv,lvRows=lv.above.slice().reverse().map((x,k,a)=>row('Qarshilik R'+(a.length-k),x.p,'dn')).join('')+
    '<div class="lr now"><span>Hozirgi narx</span><b class="num">'+fmt(an.price)+'</b></div>'+lv.below.map((x,k)=>row('Qoʻllab-quvvatlash S'+(k+1),x.p,'up')).join('');
  const zl=dir=>activeZones(dir).sort((a,b)=>Math.abs((a.top+a.bot)/2-an.price)-Math.abs((b.top+b.bot)/2-an.price)).slice(0,2)
    .map(z=>'<div class="lr"><span>'+z.kind+' '+(dir>0?'↑ talab':'↓ taklif')+'</span><b class="num '+(dir>0?'up':'dn')+'">'+fmt(z.bot)+' – '+fmt(z.top)+'</b></div>').join('');
  const zones=zl(1)+zl(-1);
  const keep=el.scrollTop;
  el.innerHTML='<div class="anaw"><div class="vbar"><div class="vtop"><span class="mute" style="font-weight:600;font-size:13px">Umumiy baho · '+esc(S.m.sym)+' '+S.tf.label+'</span><b class="'+vc+'">'+vt+'</b></div>'+
    '<div class="vtrack"><div class="vmark" style="left:'+(50+an.score/2).toFixed(1)+'%"></div></div><div class="vlab2 num"><span>Sotish −100</span><span>'+(an.score>0?'+':'')+an.score.toFixed(0)+'</span><span>+100 Sotib olish</span></div></div>'+
    '<div class="h3">Tarkibiy qismlar</div>'+cbar('Trend',an.cp.trend)+cbar('Struktura',an.cp.str)+cbar('Momentum',an.cp.mom)+cbar('Katta TF',an.mtf)+cbar('Narx zonasi',an.cp.zone)+
    '<div class="h3">Taymfreymlar boʻyicha trend</div><div class="mtf">'+mtf+'</div>'+
    '<div class="h3">Koʻrsatkichlar</div><div class="kv">'+kv('RSI 14',an.rsi!=null?an.rsi.toFixed(1):'—')+kv('ADX 14',an.adx!=null?an.adx.toFixed(1):'—')+kv('MACD',an.ml!=null?an.ml.toFixed(Math.min((S.m.dec||2)+1,5)):'—')+kv('ATR 14',fmt(an.atr))+kv('EMA 20',fmt(an.e20))+kv('EMA 50',fmt(an.e50))+kv('EMA 200',fmt(an.e200))+kv('Zona',an.pos==null?'—':an.pos<0.5?'Diskont':'Premium')+'</div>'+
    '<div class="h3">Muhim darajalar</div><div class="lvls">'+lvRows+'</div>'+
    (zones?'<div class="h3">Eng yaqin SMC zonalari</div><div class="lvls">'+zones+'</div>':'')+
    '<div class="h3">Nima uchun</div><ul class="why" style="list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:5px">'+reasons().map(([c,t])=>'<li class="'+c+'">'+esc(t)+'</li>').join('')+'</ul></div>';
  el.scrollTop=keep;
}
