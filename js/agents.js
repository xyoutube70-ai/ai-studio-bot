'use strict';
/* Magnate FX · analysis agents
   Rule-based agents read the chart from different angles, the council counts what every named strategy says right now,
   and the chief turns it all into one verdict with a plan. The written AI analysis is handed to Claude with every number used. */

const AG_IC={trend:'i-up',smc:'i-blocks',mom:'i-pulse',mtf:'i-layers',risk:'i-shield',bt:'i-flask',council:'i-strat',chief:'i-crown'};
function agentOf(key,name,role,s,R){
  const v=s>.15?['BUY','up']:s<-.15?['SELL','dn']:['NEYTRAL','mute'];
  return{key,name,role,s,R,tag:v[0],tagCls:v[1],conf:Math.round(Math.abs(s)*100)};
}
function agentsRun(){
  const an=S.an,A=S.A,I=A.I,j=an.j,price=an.price,a=an.atr,out=[]; /* order: trend, smc, momentum, higher timeframes, risk, reviewer */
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
    const g=S.sig,dist=g&&g.dir?g.risk:1.5*a,cap=TRADER?accStats().eq:1000,m=S.m,per=dist*m.cs/(m.q==='JPY'?price:1),lot=per>0?Math.floor(cap*.01/per*100)/100:0;
    R.push('Stop-loss masofasi: '+fmt(dist)+' ('+(dist/price*100).toFixed(2)+'%)');
    R.push(lot>=.01?'1% risk uchun lot: '+lot.toFixed(2)+' ('+(TRADER?'demo kapital '+usd(cap):'har $1,000 kapitalga')+')':(TRADER?'':'$1,000 kapitalda ')+'1% risk uchun 0.01 lot ham katta');
    if(marketClosed(m))R.push('Real bozor hozir yopiq — narx 24/7 bozordan, ochilishda farq boʻlishi mumkin');
    out.push(Object.assign(agentOf('risk','Risk menejeri','Volatillik · stop · lot hajmi',0,R),{tag:'RISK '+lvl,tagCls:ratio>1.4?'dn':ratio<.75?'up':'gold',lot,lvl}));
  }
  /* 6 · reviewer: how the strategies did on this chart */
  {
    const R=[];let tag='SINAMOQDA',cls='mute';
    if(ST.done>=ALL_ST){
      const L=rankRows().filter(r=>r.st.n>=8),good=L.filter(r=>r.st.net>0).length,top=topStrats(3),k=good/(L.length||1);
      R.push(L.length+' strategiyadan '+good+' tasi bu grafikda foyda bilan chiqqan');
      if(top.length)R.push('Eng yaxshilari: '+top.map(r=>S_BY[r.id].name+' ('+r.grade+')').join(', '));
      if(ST.net)R.push(ST.net.useful?'Neyron tarmoq yangi maʼlumotda yaxshi signallarni ajrata oldi (oʻrtacha '+sn(ST.net.top,2)+'R)':'Neyron tarmoq bu grafikda barqaror qonuniyat topmadi');
      [tag,cls]=k>.5?['QULAY','up']:k>.3?['OʻRTACHA','gold']:['QIYIN BOZOR','dn'];
    }else R.push(ALL_ST+' ta strategiya tarixda sinalyapti: '+ST.done+' tasi tayyor');
    out.push(Object.assign(agentOf('bt','Tekshiruvchi agent','Strategiyalarni tarixda sinash',0,R),{tag,tagCls:cls}));
  }
  return out;
}
/* one verdict: half from the agents' score, half from the council of strategies */
function brain(){
  if(!S.an){S.ag=null;return}
  const an=S.an,c=council(),score=clamp(c?.5*an.score+50*c.v:an.score,-100,100),dir=score>=25?1:score<=-25?-1:0;
  if(!dir)S.sig=waitLevels(an);
  else{
    const b=c&&(dir>0?c.buy:c.sell).find(r=>{const k=(an.price-r.now.sl)*dir;return r.grade>=55&&r.now.ago<=8&&r.now.tp!=null&&k>.4*an.atr&&k<2.5*an.atr&&(r.now.tp-an.price)*dir>=k}); /* only a fresh signal with its own target still ahead can carry the plan */
    if(b){const k=(an.price-b.now.sl)*dir;S.sig={dir,entry:an.price,sl:b.now.sl,risk:k,tp:[1,2,3].map(q=>an.price+dir*q*k),lim:null,by:S_BY[b.id].name,id:b.id,grade:b.grade}}
    else S.sig=atrPlan(an,dir);
  }
  const list=agentsRun(),vote=list.slice(0,4),risk=list[4];
  S.ag={list,council:c,chief:{dir,score,conf:Math.round(Math.abs(score)*(risk.lvl==='YUQORI'?.85:1)),buy:vote.filter(x=>x.s>.15).length,sell:vote.filter(x=>x.s<-.15).length,lot:risk.lot}};
}
function marketClosed(m){
  if(!m||m.cat==='crypto')return false;
  const n=new Date(),d=n.getUTCDay(),h=n.getUTCHours();
  return d===6||(d===5&&h>=21)||(d===0&&h<22);
}
const lr=(k,v,cls)=>'<div class="lr"><span>'+k+'</span><b class="num '+(cls||'')+'">'+v+'</b></div>';
function tvNote(){return '<p class="empty">Bu bozor TradingView grafigida ochilgan. Strategiyalar va AI tahlil jonli maʼlumotimiz bor bozorlarda ishlaydi: oltin, kumush, neft, EUR/USD, GBP/USD, USD/JPY, indekslar, aksiyalar va kripto.</p>'}
function renderAI(){
  brain();
  const el=$('p-ai');if(!el||el.hidden)return;
  if(S.mode==='tv'){el.innerHTML=tvNote();return}
  if(!S.ag){el.innerHTML='<p class="empty">Agentlar tahlil qilmoqda…</p>';return}
  const r=S.ag,c=r.chief,g=S.sig,m=S.m,cn=r.council,cls=c.dir>0?'up':c.dir<0?'dn':'mute';
  let h='<div class="aiw"><section class="chief"><div class="ah"><div class="av"><svg class="ic"><use href="#'+AG_IC.chief+'"/></svg></div><div class="an"><b>Bosh agent xulosasi</b><small>'+esc(m.sym)+' · '+S.tf.label+(cn?' · '+(cn.buy.length+cn.sell.length)+' strategiya ovozi bilan':'')+'</small></div></div>'+
    '<div class="dec"><b class="big '+cls+'">'+(c.dir>0?'BUY':c.dir<0?'SELL':'KUTISH')+'</b><p>'+(c.dir>0?'Sotib olish tomoni ustun.':c.dir<0?'Sotish tomoni ustun.':'Aniq ustunlik yoʻq, kuzatamiz.')+' Umumiy baho '+sn(c.score)+' (−100 dan +100 gacha)</p></div>'+
    '<div class="vtrack" role="img" aria-label="Umumiy baho '+sn(c.score)+'"><div class="vmark" style="left:'+(50+c.score/2).toFixed(1)+'%"></div></div><div class="vlab2 num"><span>SELL</span><span>BUY</span></div>';
  if(g.dir)h+='<div class="plan">'+lr('Kirish (hozirgi narx)',fmt(g.entry))+(g.lim!=null?lr('Yoki limit ('+g.limKind+' zonasi)',fmt(g.lim),'mute'):'')+lr('Stop-loss',fmt(g.sl),'dn')+lr('TP1 · 1R',fmt(g.tp[0]),'up')+lr('TP2 · 2R',fmt(g.tp[1]),'up')+lr('TP3 · 3R',fmt(g.tp[2]),'up')+(TRADER&&c.lot>=.01?lr('Lot (1% risk, demo)',c.lot.toFixed(2)):'')+'</div>'+
      '<p class="rr">Reja asosi: '+(g.id?esc(g.by)+' strategiyasi, ball '+g.grade:'stop '+g.by)+'</p>';
  else h+='<div class="plan">'+lr('Shundan yuqorida yopilsa, BUY kuchayadi',fmt(g.up),'up')+lr('Shundan pastda yopilsa, SELL kuchayadi',fmt(g.dn),'dn')+'</div>';
  h+='<div class="abtns">'+(TRADER&&g.dir?'<button class="btn gold wide" type="button" id="aiOrder"><svg class="ic"><use href="#i-bolt"/></svg>Shu reja bilan demo savdo</button>':'')+
    '<a class="btn" id="aiClaude" href="'+esc(claudeUrl())+'" target="_blank" rel="noopener"><svg class="ic"><use href="#i-ai"/></svg>Claude AI tahlili</a><button class="btn" type="button" id="aiTg"><svg class="ic"><use href="#i-tg"/></svg>Telegram uchun</button></div>'+
    '<textarea class="cp" id="aiBox" hidden readonly aria-label="Telegram matni"></textarea></section>';
  const col=(t,L,k)=>'<div><h4 class="'+k+'">'+t+' · '+L.length+'</h4>'+(L.length?L.slice(0,7).map(x=>'<button type="button" data-st-pick="'+x.id+'"><span>'+esc(S_BY[x.id].name)+'</span><b class="num '+gradeCls(x.grade)+'">'+x.grade+'</b></button>').join(''):'<p class="mute">yoʻq</p>')+'</div>';
  h+='<section class="card"><div class="ah"><div class="av"><svg class="ic"><use href="#'+AG_IC.council+'"/></svg></div><div class="an"><b>Strategiyalar kengashi</b><small>Hozir ochiq signali bor strategiyalar va ularning bali</small></div></div>'+
    (cn?'<div class="cncl">'+col('BUY',cn.buy,'up')+col('SELL',cn.sell,'dn')+'</div>':ST.done<ALL_ST?progHTML():'<p class="mute">Hozir ochiq signal yoʻq.</p>')+'</section>';
  for(const a of r.list){
    const plain=a.key==='risk'||a.key==='bt',bar=plain?'':'<div class="cbar"><i style="width:'+Math.max(4,a.conf)+'%;background:'+(a.s>.15?UP:a.s<-.15?DN:'#5f6779')+'"></i></div>';
    h+='<section class="card"><div class="ah"><div class="av"><svg class="ic"><use href="#'+AG_IC[a.key]+'"/></svg></div><div class="an"><b>'+a.name+'</b><small>'+a.role+'</small></div>'+
      '<span class="pill '+a.tagCls+'">'+a.tag+(!plain&&a.tag!=='NEYTRAL'?' '+a.conf+'%':'')+'</span></div>'+bar+
      '<ul class="why">'+a.R.map(t=>'<li class="'+(plain?'':a.s>.15?'p':a.s<-.15?'n':'')+'">'+esc(t)+'</li>').join('')+'</ul></section>';
  }
  h+='<p class="ainote">Agentlar qoidalar va shu brauzerda oʻqitilgan kichik neyron tarmoq bilan ishlaydi. «Claude AI tahlili» barcha raqamlarni Claude ga yuborib, yozma xulosa oladi. Bu moliyaviy maslahat emas.</p></div>';
  const keep=el.scrollTop,bx=$('aiBox'),txt=bx&&!bx.hidden?bx.value:null;el.innerHTML=h;el.scrollTop=keep;if(txt){$('aiBox').hidden=false;$('aiBox').value=txt}
  const ob=$('aiOrder');if(ob)ob.onclick=()=>openTicket({dir:g.dir,sl:g.sl,tp:g.tp[1],vol:c.lot>=.01?c.lot:.01});
  $('aiTg').onclick=()=>copyText(tgText(),$('aiTg'),$('aiBox'));
}
function tgText(){
  const g=S.sig,an=S.an,m=S.m,tf=S.tf.label,L=[];
  const link=new URL(BASE+'index.html',location.href).href+'#'+m.id+'-'+S.tf.id;
  if(g.dir){
    L.push('🎩 Magnate FX · '+m.sym+' · '+tf,'',(g.dir>0?'🟢 BUY':'🔴 SELL')+' — '+fmt(g.entry));
    if(g.id)L.push('📐 Strategiya: '+g.by+' (ball '+g.grade+'/100)');
    if(g.lim!=null)L.push('↪️ Limit: '+fmt(g.lim)+' ('+g.limKind+')');
    L.push('⛔ SL: '+fmt(g.sl),'🎯 TP1: '+fmt(g.tp[0]),'🎯 TP2: '+fmt(g.tp[1]),'🎯 TP3: '+fmt(g.tp[2]),'','📊 Signal kuchi: '+S.ag.chief.conf+'/100');
  }else{
    L.push('🎩 Magnate FX · '+m.sym+' · '+tf,'','⏳ Hozircha kutamiz','⬆️ '+fmt(g.up)+' dan yuqorida yopilsa — BUY','⬇️ '+fmt(g.dn)+' dan pastda yopilsa — SELL');
  }
  if(S.ag&&S.ag.council){const c=S.ag.council;L.push('🤖 Strategiyalar: BUY '+c.buy.length+' · SELL '+c.sell.length)}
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
function claudeUrl(){
  const an=S.an,g=S.sig,m=S.m;if(!an)return 'https://claude.ai/new';
  const hv=MTF_IDS.map(tfById).filter(t=>S.mtf[t.id]&&S.mtf[t.id].v!=null).map(t=>t.label+' '+arrow(S.mtf[t.id].v)).join(', ');
  const zs=activeZones(1).concat(activeZones(-1)).slice(-4).map(z=>z.kind+(z.dir>0?' talab ':' taklif ')+fmt(z.bot)+'–'+fmt(z.top)).join('; ');
  const r=S.ag,ag=r?r.list.map(a=>'- '+a.name+' ['+a.tag+']: '+a.R.join('; ')).join('\n'):'',cn=r&&r.council;
  const nm=L=>L.slice(0,8).map(x=>S_BY[x.id].name+' (ball '+x.grade+', '+x.now.ago+' sham oldin)').join(', ')||'yoʻq';
  const st=ST.on.map(id=>{const q=ST.res[id];return q&&!q.na?'- '+S_BY[id].name+': '+stateOf(q).long+(q.open?' Kirish '+fmt(q.open.ep)+', stop '+fmt(q.open.sl)+(q.open.tp!=null?', maqsad '+fmt(q.open.tp):''):'')+' Tarixda '+statLine(q)+', '+sn(q.st.net,1)+'R':''}).filter(Boolean).join('\n');
  const p=['Sen tajribali treyder-tahlilchisan. '+m.name+' ('+m.sym+') uchun '+S.tf.label+' taymfreymda qisqa va aniq texnik tahlil yoz, oʻzbek tilida (lotin yozuvi): trend, struktura (BOS/CHoCH), muhim darajalar, yuqoriga va pastga ssenariylar, risklar. Quyidagi strategiyalar va agentlar xulosasini tanqidiy tekshir, oxirida savdo rejasi (kirish, SL, TP) ber va bu moliyaviy maslahat emasligini eslat.',
    '','Maʼlumotlar (Magnate FX, '+new Date().toISOString().slice(0,16).replace('T',' ')+' UTC, manba: '+S.srcFull+'):',
    '- Narx: '+fmt(an.price)+'; EMA20/50/200: '+fmt(an.e20)+' / '+fmt(an.e50)+' / '+fmt(an.e200),
    '- RSI14: '+(an.rsi!=null?an.rsi.toFixed(1):'—')+'; MACD: '+(an.ml!=null?an.ml.toFixed(4):'—')+' (gist. '+(an.mh!=null?an.mh.toFixed(4):'—')+'); ATR14: '+fmt(an.atr)+'; ADX: '+(an.adx!=null?an.adx.toFixed(1):'—'),
    '- Soʻnggi struktura: '+(an.ev?an.ev.type+' '+(an.ev.dir>0?'yuqoriga':'pastga')+' '+fmt(an.ev.p):'yoʻq')+'; swing diapazon '+fmt(an.lo)+' – '+fmt(an.hi),
    '- Qarshilik: '+(an.lv.above.map(x=>fmt(x.p)).join(', ')||'—')+'; qoʻllab-quvvatlash: '+(an.lv.below.map(x=>fmt(x.p)).join(', ')||'—'),
    '- Faol SMC zonalar: '+(zs||'—')+'; taymfreymlar: '+(hv||'—'),
    '- Avtomatik baho: '+(r?r.chief.score:an.score).toFixed(0)+'/100 '+(g.dir?(g.dir>0?'BUY':'SELL')+', kirish '+fmt(g.entry)+', SL '+fmt(g.sl)+', TP '+g.tp.map(x=>fmt(x)).join(' / '):'neytral'),
    '','Grafikdagi strategiyalar:',st||'—','','Hozir ochiq signallar: BUY — '+(cn?nm(cn.buy):'—')+'. SELL — '+(cn?nm(cn.sell):'—')+'.','','Agentlar:',ag].join('\n');
  return 'https://claude.ai/new?q='+encodeURIComponent(p.slice(0,6000));
}

/* ---------- analysis tab ---------- */
function cbar(label,v){
  if(v==null)return '<div class="cb"><span>'+label+'</span><div class="bar"></div><b class="mute">—</b></div>';
  const w=Math.abs(v)*50,left=v>=0?50:50-w,col=v>0.05?UP:v<-0.05?DN:'#8b93a5';
  return '<div class="cb"><span>'+label+'</span><div class="bar"><i style="left:'+left+'%;width:'+w+'%;background:'+col+'"></i></div><b class="num" style="color:'+col+'">'+(v>0?'+':'')+v.toFixed(2)+'</b></div>';
}
function renderAnalysis(){
  const el=$('p-ana');if(!el||el.hidden)return;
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
    '<div class="vtrack"><div class="vmark" style="left:'+(50+an.score/2).toFixed(1)+'%"></div></div><div class="vlab2 num"><span>Sotish −100</span><span>'+sn(an.score)+'</span><span>+100 Sotib olish</span></div></div>'+
    '<div class="h3">Tarkibiy qismlar</div>'+cbar('Trend',an.cp.trend)+cbar('Struktura',an.cp.str)+cbar('Momentum',an.cp.mom)+cbar('Katta TF',an.mtf)+cbar('Narx zonasi',an.cp.zone)+
    '<div class="h3">Taymfreymlar boʻyicha trend</div><div class="mtf">'+mtf+'</div>'+
    '<div class="h3">Koʻrsatkichlar</div><div class="kv">'+kv('RSI 14',an.rsi!=null?an.rsi.toFixed(1):'—')+kv('ADX 14',an.adx!=null?an.adx.toFixed(1):'—')+kv('MACD',an.ml!=null?an.ml.toFixed(Math.min((S.m.dec||2)+1,5)):'—')+kv('ATR 14',fmt(an.atr))+kv('EMA 20',fmt(an.e20))+kv('EMA 50',fmt(an.e50))+kv('EMA 200',fmt(an.e200))+kv('Zona',an.pos==null?'—':an.pos<0.5?'Diskont':'Premium')+'</div>'+
    '<div class="h3">Muhim darajalar</div><div class="lvls">'+lvRows+'</div>'+
    (zones?'<div class="h3">Eng yaqin SMC zonalari</div><div class="lvls">'+zones+'</div>':'')+
    '<div class="h3">Nima uchun</div><ul class="why" style="list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:5px">'+reasons().map(([c,t])=>'<li class="'+c+'">'+esc(t)+'</li>').join('')+'</ul></div>';
  el.scrollTop=keep;
}
