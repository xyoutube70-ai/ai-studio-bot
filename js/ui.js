'use strict';
/* Magnate FX · interface wiring
   market lists + search, watchlist prices, tabs and phone views, dialogs, toasts, drawing toolbar,
   indicator and chart-type menus, install-as-app prompt. */

const FAV_DEF=['XAUUSD','US100','EURUSD','GBPUSD','USDJPY','XAGUSD','USOIL','US500','BTCUSD','ETHUSD'];
const favs=()=>{const f=store.get('favs',null);return Array.isArray(f)?f:FAV_DEF.slice()};
function toggleFav(id){
  const f=favs(),k=f.indexOf(id);if(k<0)f.push(id);else f.splice(k,1);store.set('favs',f);
  for(const b of document.querySelectorAll('[data-fav="'+CSS.escape(id)+'"]')){const on=k<0;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',on?'Sevimlilardan olib tashlash':'Sevimlilarga qoʻshish')}
  if(LS.watch.cat==='fav'&&!LS.watch.q)renderList('watch');
  toast(k<0?'Sevimlilarga qoʻshildi':'Sevimlilardan olib tashlandi');
}

/* ---------- toasts + dialogs ---------- */
function toast(msg,kind){
  const box=$('toasts'),el=document.createElement('div');el.className='toast '+(kind||'');el.textContent=msg;box.appendChild(el);
  while(box.children.length>3)box.firstChild.remove();
  setTimeout(()=>{el.style.transition='opacity .3s';el.style.opacity='0';setTimeout(()=>el.remove(),320)},kind==='err'?4200:2600);
}
function openDlg(id){
  if(id==='accDlg')openAccount();
  else if(id==='robDlg')openRobot();
  else if(id==='indDlg')renderIndDlg();
  else if(id==='stDlg')renderLib();
  else if(id==='typeDlg')renderTypeDlg();
  const d=$(id);if(!d.open){try{d.showModal()}catch(e){d.setAttribute('open','')}}
  if(id==='symDlg'){LS.sym.q=$('sq').value;renderList('sym')}
  if((id==='symDlg'||id==='stDlg')&&!isPhone())$(id==='symDlg'?'sq':'stq').focus();
}
function closeDlg(id){const d=$(id);if(d&&d.open)d.close()}
function confirmBox(msg,ok,fn){
  $('cfMsg').textContent=msg;$('cfOk').textContent=ok||'Ha';
  $('cfOk').onclick=()=>{closeDlg('cfDlg');fn()};openDlg('cfDlg');
}

/* ---------- market lists (watchlist panel + search dialog) ---------- */
const LS={
  watch:{el:'wlist',chips:'wcats',input:'wq',cat:store.get('wcat','fav'),q:'',kb:-1},
  sym:{el:'slist',chips:'scats',input:'sq',cat:'fav',q:'',kb:-1}
};
function rank(m,q){
  const id=m.id.toLowerCase(),sy=m.sym.toLowerCase().replace('/',''),nm=m.name.toLowerCase();
  let r=id===q||sy===q?0:id.startsWith(q)||sy.startsWith(q)?1:nm.startsWith(q)?2:3;
  if(m.dyn)r+=.5;return r;
}
function listFor(cat,q){
  q=(q||'').trim().toLowerCase().replace('/','');
  if(q){
    return allMarkets().filter(m=>(m.id+' '+m.sym.replace('/','')+' '+m.name+' '+(m.hl||'')+' '+(m.tv||'')).toLowerCase().includes(q))
      .sort((a,b)=>rank(a,q)-rank(b,q)||(a.dyn&&b.dyn?((Feed.px[b.hl]||{}).vol||0)-((Feed.px[a.hl]||{}).vol||0):0)).slice(0,80);
  }
  if(cat==='fav')return favs().map(mkById).filter(Boolean);
  const cur=CURATED.concat(TVM).filter(m=>m.cat===cat);
  const dyn=DYN.filter(m=>m.cat===cat).sort((a,b)=>((Feed.px[b.hl]||{}).vol||0)-((Feed.px[a.hl]||{}).vol||0));
  return cur.concat(dyn).slice(0,300);
}
function chg(m){const f=Feed.of(m);return f&&f.prev?(f.mark-f.prev)/f.prev*100:null}
const bigPx=(v,d)=>{const t=fmt(v,d),k=d>0?2:t.length>3?2:0;return k?t.slice(0,-k)+'<i>'+t.slice(-k)+'</i>':t};
function q2HTML(m,px){const q=quoteOf(m,px),ch=chg(m);return '<span class="qb">'+bigPx(q.bid,m.dec)+'</span><span class="qa">'+bigPx(q.ask,m.dec)+'</span><small class="'+(ch==null?'mute':ch>=0?'up':'dn')+'">'+(ch!=null?pct(ch):'')+'</small><small class="mute">spred '+fmt(q.ask-q.bid,m.dec)+'</small>'}
function rowHTML(m){
  const f=Feed.of(m),px=f?f.mark:null,ch=chg(m),fav=favs().includes(m.id);
  if(px)prep(m,px);
  return '<div class="mrow" data-id="'+esc(m.id)+'"'+(S.m&&S.m.id===m.id?' aria-current="true"':'')+'>'+
    '<button class="star'+(fav?' on':'')+'" type="button" data-fav="'+esc(m.id)+'" aria-pressed="'+fav+'" aria-label="'+(fav?'Sevimlilardan olib tashlash':'Sevimlilarga qoʻshish')+'"><svg class="ic sm"><use href="#i-star"/></svg></button>'+
    '<button class="mmain" type="button" data-go="'+esc(m.id)+'">'+
      '<span class="mn"><b>'+esc(m.sym)+(m.tv?'<span class="tvb">TV</span>':'')+'</b><small>'+esc(m.name)+' · '+CAT_NAME[m.cat]+'</small></span>'+
      (TRADER&&px?'<span class="q2 num" data-q2>'+q2HTML(m,px)+'</span>':'<span class="mp num"><b data-px>'+(px!=null?fmt(px,m.dec):m.tv?'':'—')+'</b><small data-ch class="chgpill '+(ch==null?'mute':ch>=0?'up':'dn')+'">'+(ch!=null?pct(ch):m.tv?'TradingView':'')+'</small></span>')+
    '</button></div>';
}
function renderList(which){
  const st=LS[which],el=$(st.el),arr=listFor(st.cat,st.q);st.kb=-1;
  if(!arr.length){
    el.innerHTML=st.cat==='fav'&&!st.q?'<p class="empty">Sevimlilar roʻyxati boʻsh. Bozor yonidagi yulduzchani bosib qoʻshing.</p>'
      :'<p class="empty">«'+esc(st.q)+'» boʻyicha hech narsa topilmadi.</p>';return;
  }
  el.innerHTML=arr.map(rowHTML).join('');
  for(const r of el.children)r.dataset.p=(Feed.of(mkById(r.dataset.id))||{}).mark||'';
}
function updateLists(){
  for(const which of['watch','sym']){
    const el=$(LS[which].el);if(which==='sym'&&!$('symDlg').open)continue;
    for(const r of el.children){
      if(!r.dataset.id)continue;
      const m=mkById(r.dataset.id),f=Feed.of(m);if(!m||!f)continue;
      prep(m,f.mark);
      const qq=r.querySelector('[data-q2]');if(qq)qq.innerHTML=q2HTML(m,f.mark);else if(TRADER){r.outerHTML=rowHTML(m);continue}
      const pb=r.querySelector('[data-px]'),cb=r.querySelector('[data-ch]'),ch=chg(m),old=parseFloat(r.dataset.p);
      if(pb)pb.textContent=fmt(f.mark,m.dec);
      if(cb){cb.textContent=ch!=null?pct(ch):'';cb.className='chgpill '+(ch==null?'mute':ch>=0?'up':'dn')}
      if(isFinite(old)&&old!==f.mark){r.classList.remove('flash-up','flash-dn');void r.offsetWidth;r.classList.add(f.mark>old?'flash-up':'flash-dn')}
      r.dataset.p=f.mark;
    }
  }
}
function markLists(){for(const which of['watch','sym'])for(const r of $(LS[which].el).children)if(r.dataset.id)r.setAttribute('aria-current',String(!!S.m&&r.dataset.id===S.m.id))}
function buildChips(which){
  const st=LS[which];
  $(st.chips).innerHTML=CATS.map(([k,l])=>'<button class="chip" type="button" data-cat="'+k+'" aria-pressed="'+(st.cat===k&&!st.q)+'">'+l+'</button>').join('');
}
async function setCat(which,cat){
  const st=LS[which];st.cat=cat;st.q='';$(st.input).value='';
  if(which==='watch')store.set('wcat',cat);
  buildChips(which);renderList(which);
  if(cat==='crypto'&&!Feed.loaded[''])await Feed.ensure('');
  if(cat==='other'&&!Feed.loaded.xyz)await Feed.ensure('xyz');
  if(st.cat===cat)renderList(which);
}
function pickMarket(id,from){
  const m=mkById(id);if(!m)return;
  closeDlg('symDlg');
  go(m.id,S.tf?S.tf.id:'1h');
  if(isPhone()&&from!=='chart')setView('chart');
}
function initLists(){
  for(const which of['watch','sym']){
    const st=LS[which];buildChips(which);
    $(st.chips).addEventListener('click',e=>{const b=e.target.closest('[data-cat]');if(b)setCat(which,b.dataset.cat)});
    $(st.el).addEventListener('click',e=>{
      const f=e.target.closest('[data-fav]');if(f){toggleFav(f.dataset.fav);return}
      const g=e.target.closest('[data-go]');if(g)pickMarket(g.dataset.go,which==='watch'&&document.body.dataset.view!=='quotes'?'chart':which);
    });
    let tmr=null;
    $(st.input).addEventListener('input',()=>{
      clearTimeout(tmr);tmr=setTimeout(async()=>{
        st.q=$(st.input).value;buildChips(which);renderList(which);
        if(st.q&&(!Feed.loaded['']||!Feed.loaded.xyz)){await Feed.ensure('');await Feed.ensure('xyz');if(st.q===$(st.input).value)renderList(which)}
      },120);
    });
    $(st.input).addEventListener('keydown',e=>{
      const rows=[...$(st.el).querySelectorAll('.mrow')];if(!rows.length)return;
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();st.kb=clamp(st.kb+(e.key==='ArrowDown'?1:-1),0,rows.length-1);rows.forEach((r,k)=>r.classList.toggle('kb',k===st.kb));rows[st.kb].scrollIntoView({block:'nearest'})}
      else if(e.key==='Enter'){e.preventDefault();const r=rows[st.kb<0?0:st.kb];if(r)pickMarket(r.dataset.id,which)}
    });
  }
  renderList('watch');
}

/* ---------- tabs + phone views ---------- */
const PANELS=TRADER?{side:['watch','st','ai','rob','ana'],bot:['trade','hist','rank','test','log']}:{side:['watch','st','ai','ana'],bot:['rank','test']};
/* on a phone every bottom tab opens one group of panels */
const VIEWS=TRADER?{quotes:['side','watch'],chart:null,trade:['bot','trade','rank','test','log'],hist:['bot','hist'],ai:['side','rob','ai','st','ana']}
  :{quotes:['side','watch'],chart:null,strat:['side','st'],rank:['bot','rank','test'],ai:['side','ai','ana']};
const RENDER={st:()=>renderStratPanel(),ai:()=>renderAI(),ana:()=>renderAnalysis(),rank:()=>renderRank(),test:()=>renderTest(),rob:()=>renderRobots()};
function selTab(group,tab){
  if(!PANELS[group].includes(tab))tab=PANELS[group][0];
  for(const b of document.querySelectorAll('[data-group="'+group+'"] [role=tab]'))b.setAttribute('aria-selected',String(b.dataset.tab===tab));
  for(const id of PANELS[group])$('p-'+id).hidden=id!==tab;
  store.set('tab.'+group,tab);if(RENDER[tab])RENDER[tab]();
}
const PHONE=matchMedia('(max-width:1023px)'),isPhone=()=>PHONE.matches;
function setView(v){
  if(!(v in VIEWS))v='chart';
  document.body.dataset.view=v;document.body.classList.remove('tools-open');$('toolsBtn').setAttribute('aria-expanded','false');
  for(const b of document.querySelectorAll('#tabbar [data-view]'))b.setAttribute('aria-current',String(b.dataset.view===v));
  const g=VIEWS[v];
  if(g){const [grp,...tabs]=g,cur=store.get('v.'+v,tabs[0]);
    for(const b of document.querySelectorAll('[data-group="'+grp+'"] [role=tab]'))b.classList.toggle('vh',!tabs.includes(b.dataset.tab));
    $(grp==='side'?'side':'bottom').classList.toggle('solo',tabs.length<2);
    selTab(grp,tabs.includes(cur)?cur:tabs[0])}
  store.set('view',v);
}

/* ---------- header + status ---------- */
function setSrc(state,txt){$('srcDot').className='dot'+(state?' '+state:'');$('srcTxt').textContent=txt||'';$('liveBadge').title=txt||''}
function showLoading(on,txt,err){$('loading').hidden=!on;$('loadTxt').textContent=txt||'Bozor maʼlumoti yuklanmoqda…';$('retry').hidden=!err}
function renderQuoteHead(){
  const m=S.m;if(!m)return;
  $('hSym').textContent=m.sym;$('hName').textContent=m.name;
  const c=$('hChg');
  if(m.tv){$('hPx').textContent='TradingView';c.textContent=CAT_NAME[m.cat];c.className='num mute';document.title=APP_NAME+' · '+m.sym;return}
  const f=Feed.of(m),last=S.data.length?S.data[S.data.length-1].c:(f?f.mark:null);
  if(last==null){$('hPx').textContent='—';c.textContent='';return}
  const base=f&&f.prev?f.prev:null,ch=base?last-base:null;
  $('hPx').textContent=fmt(last);
  c.innerHTML=ch!=null?'<i class="ab">'+sfmt(ch)+' · </i>'+pct(ch/base*100):'';c.className='num '+(ch==null?'mute':ch>=0?'up':'dn');
  document.title=APP_NAME+' · '+m.sym+' '+fmt(last);
}
function buildTFs(){
  for(const box of document.querySelectorAll('[data-tfs]'))box.innerHTML=TFS.map(t=>'<button class="tf" type="button" data-tf="'+t.id+'" aria-pressed="false">'+t.label+'</button>').join('');
}
function markTF(){for(const b of document.querySelectorAll('[data-tf]'))b.setAttribute('aria-pressed',String(!!S.tf&&b.dataset.tf===S.tf.id))}

/* ---------- drawing toolbar ---------- */
function buildTools(){
  $('tools').innerHTML=DW_TOOLS.map(([k,l,ic])=>'<button class="tl" type="button" data-tool="'+k+'" aria-pressed="'+(DW.tool===k)+'" title="'+l+'" aria-label="'+l+'"><svg class="ic"><use href="#'+ic+'"/></svg></button>').join('')+
    '<span class="tsep"></span>'+
    '<button class="tl" type="button" id="tMag" aria-pressed="'+DW.magnet+'" title="Magnit — chizmani sham narxiga yopishtirish" aria-label="Magnit"><svg class="ic"><use href="#i-magnet"/></svg></button>'+
    '<button class="tl" type="button" id="tHide" aria-pressed="'+DW.hide+'" title="Chizmalarni yashirish" aria-label="Chizmalarni yashirish"><svg class="ic"><use href="#'+(DW.hide?'i-eyeoff':'i-eye')+'"/></svg></button>'+
    '<button class="tl" type="button" id="tClear" title="Shu bozordagi barcha chizmalarni oʻchirish" aria-label="Barcha chizmalarni oʻchirish"><svg class="ic"><use href="#i-trash"/></svg></button>';
  $('dwColors').innerHTML=DW_COLORS.map(c=>'<button type="button" data-c="'+c+'" style="background:'+c+'" aria-label="Rang '+c+'"></button>').join('');
}
function initTools(){
  buildTools();
  $('tools').addEventListener('click',e=>{
    const t=e.target.closest('[data-tool]');
    if(t){
      if(S.mode!=='chart'){toast('Chizish asboblari Magnate grafigida ishlaydi','err');return}
      setTool(t.dataset.tool===DW.tool?'cursor':t.dataset.tool);
      if(isPhone()&&DW.tool!=='cursor'){document.body.classList.remove('tools-open');$('toolsBtn').setAttribute('aria-expanded','false');toast(DW_NAME[DW.tool]+': grafikka bosing')}
      return;
    }
    if(e.target.closest('#tMag')){DW.magnet=!DW.magnet;store.set('magnet',DW.magnet);$('tMag').setAttribute('aria-pressed',String(DW.magnet));toast('Magnit '+(DW.magnet?'yoqildi':'oʻchirildi'));return}
    if(e.target.closest('#tHide')){DW.hide=!DW.hide;store.set('dwhide',DW.hide);DW.sel=null;showDwBar();buildTools();setTool(DW.tool);dw.update();return}
    if(e.target.closest('#tClear')){
      if(!DW.list.length){toast('Bu bozorda chizma yoʻq');return}
      confirmBox(S.m.sym+' dagi barcha chizmalar ('+DW.list.length+' ta) oʻchirilsinmi?','Oʻchirish',()=>{DW.list=[];DW.sel=null;dwSave();showDwBar();dw.update()});
    }
  });
  $('toolsBtn').addEventListener('click',()=>{const on=!document.body.classList.contains('tools-open');document.body.classList.toggle('tools-open',on);$('toolsBtn').setAttribute('aria-expanded',String(on))});
  $('dwColors').addEventListener('click',e=>{const b=e.target.closest('[data-c]');const d=DW.list.find(x=>x.id===DW.sel);if(b&&d){d.color=b.dataset.c;dwSave();showDwBar();dw.update()}});
  $('dwDel').addEventListener('click',dwDelete);
}

/* ---------- indicator + chart type menus ---------- */
const IND_UI=[
  ['Grafik ustida',[
    ['ema','EMA (eksponensial oʻrtacha)','Uchta davr: tez, oʻrta, sekin',[['a',2,500],['b',2,500],['c',2,1000]]],
    ['sma','SMA (oddiy oʻrtacha)','',[['n',2,1000]]],
    ['bb','Bollinger tasmalari','Davr va standart ogʻish',[['n',5,200],['k',.5,5]]],
    ['vwap','VWAP','Kunlik oʻrtacha narx (hajm bilan)',null],
    ['st','Supertrend','ATR davri va koʻpaytiruvchi',[['n',3,100],['k',.5,10]]],
    ['psar','Parabolic SAR','Trend teskari burilish nuqtalari',null],
    ['vol','Hajm','Sham ostida savdo hajmi',null]]],
  ['Pastki oynalar',[
    ['rsi','RSI','Kuch indeksi (70/30 chegaralari)',[['n',2,100]]],
    ['macd','MACD','12 · 26 · 9',null],
    ['stoch','Stoxastik','14 · 3 · 3 (80/20 chegaralari)',null],
    ['atr','ATR','Oʻrtacha haqiqiy diapazon (14)',null],
    ['adx','ADX','Trend kuchi (14), 25 dan yuqori — kuchli',null]]],
  ['Smart Money',[
    ['str','BOS / CHoCH','Struktura buzilishi va xarakter oʻzgarishi',null],
    ['ob','Order block','Faol talab va taklif bloklari',null],
    ['fvg','FVG','Adolatli qiymat boʻshliqlari',null],
    ['lvl','Darajalar','Qarshilik va qoʻllab-quvvatlash',null],
    ['liq','Likvidlik','Teng choʻqqilar va tublar (EQH / EQL)',null],
    ['kz','Sessiyalar (Kill Zones)','Osiyo, London va Nyu-York soatlari, 1H gacha',null]]],
  [TRADER?'Savdo va AI':'AI',[
    ['sig','Bosh agent rejasi','Kirish, stop va TP1–TP3 chiziqlari',null]].concat(TRADER?[['pos','Ochiq savdolar','Pozitsiya va buyurtmalar grafikda',null]]:[])]
];
const OVERLAY_KEYS=['ema','sma','bb','vwap','st','psar','vol','rsi','macd','stoch','atr','adx'];
function renderIndDlg(){
  $('indBody').innerHTML=IND_UI.map(([title,rows])=>'<div class="ig"><h3>'+title+'</h3>'+rows.map(([k,name,desc,params])=>
    '<div class="irow"><div class="in"><b>'+name+'</b>'+(desc?'<small>'+desc+'</small>':'')+'</div>'+
    (params?'<div class="pp">'+params.map(([p,a,b])=>'<input type="number" inputmode="decimal" data-ik="'+k+'" data-ip="'+p+'" min="'+a+'" max="'+b+'" step="'+(b<=10?'0.1':'1')+'" value="'+IND[k][p]+'" aria-label="'+name+' parametri">').join('')+'</div>':'')+
    '<label class="sw2"><input type="checkbox" data-ion="'+k+'" '+(IND[k].on?'checked':'')+' aria-label="'+name+'"><i></i></label></div>').join('')+'</div>').join('')+
    '<p class="fine">Sozlamalar shu qurilmada saqlanadi.</p>';
}
function indApply(k){
  saveInd();
  if(OVERLAY_KEYS.includes(k)){rebuildInd()}
  else if(k==='sig')renderSigLines();
  else if(k==='pos')renderPosLines();
  else renderOverlay();
  legend(null);
}
function initIndDlg(){
  $('indBody').addEventListener('change',e=>{
    const t=e.target;
    if(t.dataset.ion){IND[t.dataset.ion].on=t.checked;indApply(t.dataset.ion);return}
    if(t.dataset.ik){const k=t.dataset.ik,p=t.dataset.ip,v=parseFloat(t.value);
      if(!isFinite(v)){t.value=IND[k][p];return}
      IND[k][p]=clamp(p==='k'?Math.round(v*10)/10:Math.round(v),+t.min,+t.max);t.value=IND[k][p];
      if(IND[k].on)indApply(k);else saveInd();}
  });
}
function renderTypeDlg(){
  $('typeBody').innerHTML=CTYPES.map(([k,l,ic])=>'<button class="mi" type="button" data-ct="'+k+'" aria-pressed="'+(ctype===k)+'"><svg class="ic"><use href="#'+ic+'"/></svg>'+l+'</button>').join('');
}

/* ---------- install as app ---------- */
let installEvt=null;
const isStandalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const isIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function showInstall(){$('instBtn').hidden=isStandalone()||!(installEvt||isIOS())}
/* the app is the installable part; the site links to it */
function initInstall(){
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e;showInstall()});
  addEventListener('appinstalled',()=>{installEvt=null;showInstall();toast('Magnate Trader oʻrnatildi')});
  $('instBtn').addEventListener('click',async()=>{
    if(installEvt){installEvt.prompt();try{await installEvt.userChoice}catch(e){}installEvt=null;showInstall()}
    else openDlg('instDlg');
  });
  showInstall();
}

/* ---------- global wiring ---------- */
function initUI(){
  buildTFs();initTools();initLists();initIndDlg();initStrat();if(TRADER)initInstall();
  document.addEventListener('click',e=>{
    const o=e.target.closest('[data-open]');if(o){e.preventDefault();openDlg(o.dataset.open);return}
    const c=e.target.closest('[data-close]');if(c){const d=c.closest('dialog');if(d)d.close();return}
    const tf=e.target.closest('[data-tf]');if(tf&&S.m){go(S.m.id,tf.dataset.tf);return}
    const ct=e.target.closest('[data-ct]');if(ct){setChartType(ct.dataset.ct);closeDlg('typeDlg');return}
    const v=e.target.closest('#tabbar [data-view]');if(v){setView(v.dataset.view);return}
  });
  for(const d of document.querySelectorAll('dialog'))d.addEventListener('click',e=>{if(e.target===d)d.close()});
  for(const g of['side','bot'])document.querySelector('[data-group="'+g+'"]').addEventListener('click',e=>{
    const b=e.target.closest('[role=tab]');if(!b)return;selTab(g,b.dataset.tab);
    if(isPhone())store.set('v.'+document.body.dataset.view,b.dataset.tab);
  });
  selTab('side',store.get('tab.side','st'));selTab('bot',store.get('tab.bot',PANELS.bot[0]));
  PHONE.addEventListener('change',()=>{for(const b of document.querySelectorAll('.vh'))b.classList.remove('vh');if(isPhone())setView('chart')});
  $('symBtn').addEventListener('click',()=>openDlg('symDlg'));
  $('home').addEventListener('click',e=>{e.preventDefault();go('XAUUSD',S.tf?S.tf.id:'1h');if(isPhone())setView('chart')});
  $('botToggle').addEventListener('click',()=>{const on=!document.body.classList.contains('botmin');document.body.classList.toggle('botmin',on);store.set('botmin',on);$('botToggle').setAttribute('aria-expanded',String(!on))});
  if(store.get('botmin',false))document.body.classList.add('botmin');
  if(TRADER)initTradePanels();
  document.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.key.length!==1||!/[a-z0-9]/i.test(e.key))return;
    if(document.querySelector('dialog[open]')||(e.target.closest&&e.target.closest('input,textarea,select')))return;
    e.preventDefault();$('sq').value=e.key;openDlg('symDlg');
  });
}
