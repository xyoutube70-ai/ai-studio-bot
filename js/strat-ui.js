'use strict';
/* Magnate FX · strategies on screen
   chart layer (lines, zones, patterns, trades), chips, picker, analysis cards, AI ranking of all strategies on the open chart. */

const ST_MAX=5,ST_COL=[GOLD,BLUE,VIO,'#26b5a6','#f0a35c'],HEAVY=new Set(['lor']);
const ST={on:[],hide:new Set(),col:{},res:{},C:null,sel:null,bars:0,seen:{},rank:{},net:null,done:0,busy:false,at:0,tok:0,w:null,cat:'ai',q:''};
const ALL_ST=SINFO.length;
{const s=store.get('strats',null);ST.on=(Array.isArray(s)?s:['ob']).filter(id=>S_BY[id]).slice(0,ST_MAX);ST.sel=ST.on[ST.on.length-1]||null}
const stColor=id=>{if(!ST.col[id]){const used=ST.on.map(x=>ST.col[x]);ST.col[id]=ST_COL.find(c=>!used.includes(c))||GOLD}return ST.col[id]};
const SIDE=d=>d>0?'BUY':'SELL';

/* ---------- calculation ---------- */
function stratRun(fresh){
  if(S.mode!=='chart'||!S.data.length){ST.C=null;ST.res={};stratRefresh();return}
  const n=S.data.length,old=ST.res,grew=n!==ST.bars||fresh;ST.bars=n;
  ST.C=mkCtx(S.data,S.m,S.tf.sec);ST.res={};
  for(const id of ST.on){
    if(HEAVY.has(id)&&!grew&&old[id]){ST.res[id]=old[id];continue}
    try{ST.res[id]=evaluate(ST.C,id)}catch(e){console.error(id,e)}
    const r=ST.res[id],o=r&&r.open;
    if(o&&!fresh&&grew&&o.ei===n-1&&ST.seen[id]!==o.si+S.m.id+S.tf.id){ST.seen[id]=o.si+S.m.id+S.tf.id;toast(S_BY[id].name+': yangi '+SIDE(o.dir)+' signal · '+S.m.sym+' '+S.tf.label,o.dir>0?'up':'dn')}
  }
  stratRefresh();
}
function stratRefresh(){if(sl)sl.update();renderChips();renderStratPanel();renderTest()}
function stratToggle(id,silent){
  const k=ST.on.indexOf(id);
  if(k>=0){ST.on.splice(k,1);ST.hide.delete(id);delete ST.col[id];if(ST.sel===id)ST.sel=ST.on[ST.on.length-1]||null}
  else{
    if(ST.on.length>=ST_MAX){toast('Grafikda koʻpi bilan '+ST_MAX+' ta strategiya. Avval birini olib tashlang.','err');return false}
    ST.on.push(id);ST.sel=id;stColor(id);
  }
  store.set('strats',ST.on);stratRun(true);markStrats();
  if(k<0&&!silent)toast(S_BY[id].name+' grafikka qoʻyildi');
  return k<0;
}
function markStrats(){for(const b of document.querySelectorAll('[data-st-add]')){const on=ST.on.includes(b.dataset.stAdd);b.setAttribute('aria-pressed',String(on));b.setAttribute('aria-label',S_BY[b.dataset.stAdd].name+(on?': grafikdan olib tashlash':': grafikka qoʻyish'))}}
/* one line that says where the strategy stands right now */
function stateOf(r){
  if(!r)return{t:'…',c:'mute'};
  if(r.na)return{t:'taymfreym mos emas',c:'mute'};
  if(r.forming)return{t:SIDE(r.forming.dir)+'?',c:'gold',long:SIDE(r.forming.dir)+' signali shakllanmoqda. Sham yopilishini kuting.'};
  if(r.open){const a=S.data.length-1-r.open.ei;return{t:SIDE(r.open.dir)+' '+sn(r.open.r,1)+'R',c:r.open.dir>0?'up':'dn',long:SIDE(r.open.dir)+(a?' '+a+' sham oldin ochilgan':' — yangi signal')+', hozir '+sn(r.open.r,1)+'R'}}
  return{t:'kutish',c:'mute',long:'Hozir signal yoʻq, shart bajarilishini kutamiz.'};
}

/* ---------- chart layer ---------- */
class StratLayer{
  constructor(){
    const v=f=>({zOrder:()=>f?'top':'bottom',renderer:()=>({draw:t=>t.useMediaCoordinateSpace(s=>this.paint(s,f))})});
    this.v=[v(0),v(1)];this.req=null;
  }
  attached(p){this.req=p.requestUpdate}
  detached(){this.req=null}
  paneViews(){return this.v}
  update(){if(this.req)this.req()}
  /* keep the selected strategy's stop and target in view, without squashing the candles */
  autoscaleInfo(a,b){
    const r=ST.res[ST.sel],p=r&&r.open;if(!p||ST.hide.has(ST.sel)||S.mode!=='chart'||b<S.data.length-2)return null;
    let hi=-Infinity,lo=Infinity;for(let i=Math.max(0,Math.floor(a));i<=Math.min(S.data.length-1,b);i++){hi=Math.max(hi,S.data[i].h);lo=Math.min(lo,S.data[i].l)}
    const k=(hi-lo)*.4,v=[p.sl,p.tp].filter(x=>x!=null);return v.length?{priceRange:{minValue:Math.max(lo-k,Math.min(lo,...v)),maxValue:Math.min(hi+k,Math.max(hi,...v))}}:null;
  }
  paint(sc,front){
    if(S.mode!=='chart'||!ST.C||!ST.on.length)return;
    const ctx=sc.context,W=sc.mediaSize.width,H=sc.mediaSize.height,ts=chart.timeScale(),x0=ts.logicalToCoordinate(0),x1=ts.logicalToCoordinate(1);if(x0==null||x1==null)return;
    const sp=x1-x0,n=ST.C.n,g={ctx,W,H,sp,n,used:[],X:i=>x0+i*sp,Y:p=>main.priceToCoordinate(p),i0:Math.max(0,Math.floor(-x0/sp)-1),i1:Math.min(n-1,Math.ceil((W-x0)/sp)+1)};
    ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
    const list=ST.on.filter(id=>!ST.hide.has(id)&&ST.res[id]&&!ST.res[id].na).sort((a,b)=>(a===ST.sel)-(b===ST.sel));
    /* the selected strategy is drawn in full, the others stay faint and without captions */
    const dim=id=>{ctx.globalAlpha=id===ST.sel?1:.38};
    const o=front&&list.includes(ST.sel)?ST.res[ST.sel].open:null,plan=o&&o.ei<=g.i1?planTags(g,o):null; /* their places are kept free first and they are drawn last, on top */
    if(front)for(const id of list.slice().reverse()){dim(id);paintTrades(g,ST.res[id],id,ST.on.indexOf(id))}
    for(const id of list){dim(id);front?paintFront(g,ST.res[id],id):paintBack(g,ST.res[id],id)}
    if(plan){ctx.globalAlpha=1;paintPlan(g,o,plan)}
    ctx.restore();
  }
}
const dirC=(d,c)=>c||(d>0?UP:d<0?DN:'#8b93a5');
const F_LAB='600 10.5px Inter,system-ui,sans-serif';
/* text that never covers other text; returns false when there is no room */
function lab(g,t,x,y,c,align,force){
  const {ctx}=g;ctx.font=F_LAB;const w=ctx.measureText(t).width,X=align==='c'?x-w/2:align==='r'?x-w:x,hit=yy=>g.used.some(u=>X<u[2]+3&&X+w>u[0]-3&&yy-6<u[3]&&yy+6>u[1]);
  let yy=y;if(hit(yy)){yy=[y-13,y+13,y-26,y+26].find(v=>!hit(v));if(yy===undefined){if(!force)return false;yy=y}}
  if(X>g.W||X+w<0)return false;
  g.used.push([X,yy-6,X+w,yy+6]);ctx.textAlign='left';ctx.textBaseline='middle';ctx.lineWidth=3;ctx.strokeStyle='rgba(15,18,23,.88)';ctx.strokeText(t,X,yy);ctx.fillStyle=c;ctx.fillText(t,X,yy);return true;
}
/* entry, stop and target of the open trade: tags at the right edge, in price order, and nothing else is written over them */
const F_TAG='700 11px Inter,system-ui,sans-serif';
function planTags(g,t){
  const {ctx,W,H,Y}=g,sl=t.tsl!=null?t.tsl:t.sl;ctx.font=F_TAG;
  const L=[[t.tp,UP,'TP ','#04231a'],[sl,DN,'SL ','#2a0507'],[t.ep,'#e9ebf0',SIDE(t.dir)+' ','#0f1217',[2,3]]].filter(r=>r[0]!=null)
    .map(([p,c,k,fg,ds])=>({y:Y(p),c,fg,ds:ds||[],text:k+fmt(p)})).filter(r=>r.y!=null&&r.y>-2&&r.y<H+2).sort((a,b)=>a.y-b.y);
  L.forEach((r,k)=>{r.w=ctx.measureText(r.text).width+12;r.x=W-r.w-4;r.ty=Math.max(11,r.y,k?L[k-1].ty+20:0)});
  for(let k=L.length-1,m=H-11;k>=0;k--){L[k].ty=Math.min(L[k].ty,m);m=L[k].ty-20}
  for(const r of L)g.used.push([r.x,r.ty-9,r.x+r.w,r.ty+9]);
  return L;
}
function paintPlan(g,t,L){
  const {ctx,W}=g,xa=g.X(t.ei);
  for(const r of L){ctx.strokeStyle=r.c;ctx.lineWidth=1.3;ctx.setLineDash(r.ds);ctx.beginPath();ctx.moveTo(xa,r.y);ctx.lineTo(W,r.y);ctx.stroke()}
  ctx.setLineDash([]);ctx.font=F_TAG;ctx.textAlign='left';ctx.textBaseline='middle';
  for(const r of L){ctx.fillStyle=r.c;ctx.beginPath();ctx.roundRect?ctx.roundRect(r.x,r.ty-9,r.w,18,4):ctx.rect(r.x,r.ty-9,r.w,18);ctx.fill();ctx.fillStyle=r.fg;ctx.fillText(r.text,r.x+6,r.ty+.5)}
}
function paintBack(g,r,id){
  const {ctx,X,Y,W,H,sp,i0,i1,n}=g,R=r.R,xe=i=>i==null?W:X(i)+sp/2;
  for(const v of R.vb){if(v.i2<i0||v.i1>i1)continue;ctx.fillStyle=v.c;ctx.fillRect(X(v.i1)-sp/2,0,(v.i2-v.i1+1)*sp,H)}
  for(const p of R.prof){if(p.b<i0||p.a>i1)continue;const mx=p.v[p.m]||1,wd=Math.min((p.b-p.a+1)*sp*.55,W*.3);
    for(let k=0;k<p.v.length;k++){const y1=Y(p.lo+(k+1)*p.w),y2=Y(p.lo+k*p.w);if(y1==null||y2==null)continue;const lv=p.lo+(k+.5)*p.w;ctx.fillStyle=k===p.m?'rgba(226,181,92,.5)':lv>=p.val&&lv<=p.vah?'rgba(77,141,255,.3)':'rgba(139,147,165,.2)';ctx.fillRect(X(p.a)-sp/2,y1+.5,wd*p.v[k]/mx,Math.max(1,y2-y1-1))}}
  for(const c of R.clouds){const off=c.off||0;let s=-1,sg=0;const flush=e=>{if(s<0||e<=s)return;ctx.beginPath();for(let i=s;i<=e;i++)ctx.lineTo(X(i+off),Y(c.a[i]));for(let i=e;i>=s;i--)ctx.lineTo(X(i+off),Y(c.b[i]));ctx.closePath();ctx.fillStyle=sg>0?c.up:c.dn;ctx.fill();
      if(c.cu){ctx.lineWidth=1;for(const [v,q] of [[c.a,sg>0?c.cu:c.cd],[c.b,sg>0?c.cu:c.cd]]){ctx.beginPath();for(let i=s;i<=e;i++)ctx.lineTo(X(i+off),Y(v[i]));ctx.strokeStyle=q;ctx.stroke()}}};
    for(let i=Math.max(0,i0-off-1);i<=Math.min(n-1,i1);i++){if(c.a[i]==null||c.b[i]==null){flush(i-1);s=-1;continue}const q=c.a[i]>=c.b[i]?1:-1;if(s<0){s=i;sg=q}else if(q!==sg){flush(i);s=i;sg=q}if(i===Math.min(n-1,i1))flush(i)}}
  for(const z of R.zones){if((z.i2!=null&&z.i2<i0)||z.i1>i1)continue;const y1=Y(z.top),y2=Y(z.bot);if(y1==null||y2==null)continue;
    const x=X(z.i1)-sp/2,w=Math.max(3,xe(z.i2)-x),c=z.label==='FVG'||z.label==='IFVG'?(z.dir>0?BLUE:'#f0a35c'):dirC(z.dir,z.c),live=z.i2==null;
    ctx.fillStyle=rgba(c.length===7?c:'#8b93a5',z.dir===0?.1:live?.16:.13);ctx.fillRect(x,Math.min(y1,y2),w,Math.max(2,Math.abs(y2-y1)));
    if(live||z.dir===0){ctx.strokeStyle=rgba(c,.45);ctx.lineWidth=1;ctx.strokeRect(x+.5,Math.min(y1,y2)+.5,w-1,Math.max(1,Math.abs(y2-y1)-1))}}
  if(id===ST.sel){const t=r.open||r.trades[r.trades.length-1];if(t&&!(t.xi!=null&&t.xi<i0)){
    const x=X(t.ei)-sp/2,w=(t.xi==null?Math.max(X(n-1)+sp*6,W):X(t.xi)+sp/2)-x,ye=Y(t.ep),ys=Y(t.sl),yt=t.tp!=null?Y(t.tp):null,a=t.xi==null?1:.5;
    if(ye!=null&&ys!=null){ctx.fillStyle='rgba(239,79,89,'+.15*a+')';ctx.fillRect(x,Math.min(ye,ys),w,Math.abs(ys-ye))}
    if(ye!=null&&yt!=null){ctx.fillStyle='rgba(31,194,139,'+.15*a+')';ctx.fillRect(x,Math.min(ye,yt),w,Math.abs(yt-ye))}}}
}
function paintFront(g,r,id){
  const {ctx,X,Y,W,sp,i0,i1,n}=g,R=r.R,dash=d=>ctx.setLineDash(d||[]);
  for(const l of R.lines){const off=l.off||0;ctx.strokeStyle=l.c;ctx.fillStyle=l.c;ctx.lineWidth=l.w;dash(l.dash);
    if(l.dots){for(let i=i0;i<=i1;i++){if(l.v[i]==null)continue;ctx.beginPath();ctx.arc(X(i),Y(l.v[i]),clamp(sp*.18,1,2.2),0,7);ctx.fill()}continue}
    ctx.beginPath();let pen=false;for(let i=Math.max(0,i0-off-1);i<=Math.min(n-1,i1-off+1);i++){const v=l.v[i];if(v==null){pen=false;continue}const y=Y(v);if(y==null)continue;pen?ctx.lineTo(X(i+off),y):ctx.moveTo(X(i+off),y);pen=true}ctx.stroke()}
  for(const s of R.segs){const b=s.i2==null?null:s.i2;if((b!=null&&b<i0)||s.i1>i1+30)continue;const y1=Y(s.p1),y2=Y(s.p2);if(y1==null||y2==null)continue;
    const c=dirC(s.d,s.c),xa=X(s.i1),xb=b==null?W:X(b);ctx.strokeStyle=c;ctx.lineWidth=s.w||1.3;dash(s.dash);ctx.beginPath();ctx.moveTo(xa,y1);ctx.lineTo(xb,y2);ctx.stroke()}
  for(const p of R.poly){const a=p.pts[0][0],b=p.pts[p.pts.length-1][0];if(b<i0||a>i1)continue;dash();const c=dirC(p.d,p.c),q=p.pts.map(([i,v])=>[X(i),Y(v)]);if(q.some(z=>z[1]==null))continue;
    for(const f of p.fill||[]){ctx.beginPath();f.forEach(k=>ctx.lineTo(q[k][0],q[k][1]));ctx.closePath();ctx.fillStyle=rgba(c,.13);ctx.fill()}
    ctx.strokeStyle=c;ctx.lineWidth=2;ctx.beginPath();q.forEach(z=>ctx.lineTo(z[0],z[1]));ctx.stroke();
    if(sp>1.6&&id===ST.sel)(p.lb||[]).forEach((t,k)=>{if(!t)return;const nb=q[k-1]||q[k+1],up=q[k][1]<nb[1];lab(g,t,q[k][0],q[k][1]+(up?-11:11),c,'c',true)})}
  dash();
  if(sp>1.4&&id===ST.sel){
    const took=new Set(r.trades.map(t=>t.si));if(r.open)took.add(r.open.si);const sb=new Set(R.sig.map(q=>q.i)); /* signals skipped while a trade was open stay unlabelled */
    for(const m of R.marks.slice(-400)){if(m.i<i0||m.i>i1||(m.soft&&sp<5)||(sb.has(m.i)&&!took.has(m.i)))continue;const y=Y(m.p);if(y!=null)lab(g,m.text,X(m.i),y+(m.pos<0?22:m.pos>0?-22:0),m.soft?'#8b93a5':dirC(m.d,m.c),'c')}
    for(const s of R.segs.slice().reverse()){if(!s.label)continue;const b=s.i2==null?null:s.i2;if((b!=null&&b<i0)||s.i1>i1)continue;const y=Y(s.p2),xb=b==null?W:X(b),xa=X(s.i1);if(y==null||(xb-xa<14&&b!=null))continue;
      const xm=(Math.max(0,xa)+Math.min(W,xb))/2;b==null?lab(g,s.label,W-8,y-8,dirC(s.d,s.c),'r'):lab(g,s.label,xm,s.p1===s.p2?y-7:Y((s.p1+s.p2)/2)-9,dirC(s.d,s.c),'c')}
    const seen=new Set();for(const z of R.zones.slice().reverse()){if((z.i2!=null&&z.i2<i0)||z.i1>i1||!z.label)continue;const y=Y(z.top);if(y==null)continue;const w=(z.i2==null?W:X(z.i2))-Math.max(0,X(z.i1));if(w<20||seen.size>14)continue;seen.add(z);
      lab(g,z.label,Math.max(X(z.i1),0)+5,y+8,z.label==='FVG'||z.label==='IFVG'?(z.dir>0?'#8fb6ff':'#f7c08d'):z.dir>0?'#5ad9aa':z.dir<0?'#f6858c':'#aab1c0','l')}
    const vs=R.vb.filter(v=>v.i2>=i0&&v.i1<=i1).slice(-3);for(const v of vs)lab(g,v.label,X((v.i1+v.i2)/2),g.H-14,'#f0cf80','c');
  }
}
/* arrows at every signal; the selected strategy also shows each result and the plan of its last trade */
function paintTrades(g,r,id,k){
  const {ctx,X,Y,W,sp,i0,i1,n}=g,sel=id===ST.sel,d=S.data,T=r.open?r.trades.concat(r.open):r.trades;let shown=0;
  if(sel&&sp>1.5){ctx.setLineDash([2,3]);ctx.lineWidth=1.4;for(const t of T){if(t.xi==null||t.xi<i0||t.ei>i1)continue;ctx.strokeStyle=t.r>0?'rgba(31,194,139,.8)':'rgba(239,79,89,.8)';ctx.beginPath();ctx.moveTo(X(t.ei),Y(t.ep));ctx.lineTo(X(t.xi),Y(t.xp));ctx.stroke();ctx.beginPath();ctx.arc(X(t.xi),Y(t.xp),2.4,0,7);ctx.fillStyle=t.r>0?UP:DN;ctx.fill()}ctx.setLineDash([])}
  const arrow=(i,dir,hollow,text)=>{const y0=Y(dir>0?d[i].l:d[i].h);if(y0==null)return;const x=X(i),y=y0+dir*(9+k*13),s=clamp(sp*.55,3.6,6.4),c=dir>0?UP:DN;
    ctx.beginPath();ctx.moveTo(x,y-dir*s);ctx.lineTo(x-s,y+dir*s*.75);ctx.lineTo(x+s,y+dir*s*.75);ctx.closePath();
    if(hollow){ctx.strokeStyle=c;ctx.lineWidth=1.6;ctx.stroke()}else{ctx.fillStyle=c;ctx.fill();ctx.lineWidth=1;ctx.strokeStyle='rgba(15,18,23,.8)';ctx.stroke()}
    g.used.push([x-s,y-s,x+s,y+s]);if(text)lab(g,text,x,y+dir*(s+8),c,'c')};
  for(let q=T.length-1;q>=0;q--){const t=T[q];if(t.si>i1)continue;if(t.si<i0)break;arrow(t.si,t.dir,false,sel&&sp>=5&&shown++<8?SIDE(t.dir):'')}
  if(r.forming&&r.forming.i<=i1)arrow(r.forming.i,r.forming.dir,true,SIDE(r.forming.dir)+'?');
}

/* ---------- chips over the chart ---------- */
function renderChips(){
  const el=$('schips');if(!el)return;
  el.innerHTML=(S.mode==='chart'?ST.on.map(id=>{const s=stateOf(ST.res[id]);return '<span class="schip'+(id===ST.sel?' on':'')+(ST.hide.has(id)?' off':'')+'"><button type="button" data-st-sel="'+id+'"><i style="background:'+stColor(id)+'"></i>'+esc(S_BY[id].name)+' <b class="num '+s.c+'">'+s.t+'</b></button><button type="button" class="sx" data-st-rm="'+id+'" aria-label="'+esc(S_BY[id].name)+' ni olib tashlash"><svg class="ic"><use href="#i-x"/></svg></button></span>'}).join('')+
    '<button type="button" class="schip add" data-open="stDlg"><svg class="ic"><use href="#i-plus"/></svg>Strategiya</button>':'');
}

/* ---------- picker ---------- */
const gradeCls=g=>g>=62?'up':g>=48?'gold':'dn';
function rankRows(){return SINFO.map(x=>ST.rank[x.id]).filter(r=>r&&!r.na)}
function topStrats(k){return rankRows().filter(r=>r.st.n>=12&&r.st.net>0).sort((a,b)=>b.grade-a.grade).slice(0,k)}
function stRow(x){
  const r=ST.rank[x.id],on=ST.on.includes(x.id);
  const res=!r?(ST.busy?'<span class="sk"></span>':''):r.na?'<small class="mute">'+(r.na==='xato'?'—':r.na+' gacha')+'</small>':'<b class="num '+gradeCls(r.grade)+'">'+r.grade+'</b><small class="num '+(r.st.net>0?'up':'dn')+'">'+sn(r.st.net,1)+'R</small>';
  return '<div class="srow'+(on?' on':'')+'"><button type="button" class="smain" data-st-pick="'+x.id+'">'+thumb(x.pic)+'<span class="sn1"><b>'+esc(x.name)+'</b><small>'+esc(x.by)+' · '+x.tfs.map(t=>tfById(t).label).join(', ')+'</small></span><span class="sres">'+res+'</span></button>'+
    '<button type="button" class="sadd" data-st-add="'+x.id+'" aria-pressed="'+on+'"><svg class="ic p"><use href="#i-plus"/></svg><svg class="ic c"><use href="#i-check"/></svg></button></div>';
}
function renderLib(){
  const q=ST.q.trim().toLowerCase(),box=$('stList');
  $('stCats').innerHTML=SCATS.map(([k,l])=>'<button type="button" class="chip" data-st-cat="'+k+'" aria-pressed="'+(ST.cat===k&&!q)+'">'+l+(k==='ai'?'':' <i class="num">'+SINFO.filter(x=>x.cat===k).length+'</i>')+'</button>').join('');
  let list,head='';
  if(q)list=SINFO.filter(x=>(x.name+' '+x.by+' '+x.d+' '+SCAT_NAME[x.cat]).toLowerCase().replace(/ʻ|ʼ|'/g,'').includes(q.replace(/ʻ|ʼ|'|‘|’/g,'')));
  else if(ST.cat==='ai'){
    list=topStrats(10).map(r=>S_BY[r.id]);
    head=S.mode==='tv'?'<p class="lnote">Bu bozor TradingView grafigida. Strategiyalar oltin, forex (EUR, GBP, JPY), neft, indeks, aksiya va kriptoda ishlaydi.</p>':
      ST.done<ALL_ST?progHTML():'<p class="lnote">AI '+ALL_ST+' ta strategiyani '+esc(S.m.sym)+' '+S.tf.label+' tarixida sinadi. Quyida eng yaxshi natija berganlari. Oʻtmish natijasi kelajakni kafolatlamaydi.</p>'+(list.length>2?'<button type="button" class="btn gold sm" data-st-top="3">Eng yaxshi 3 tasini grafikka qoʻy</button>':'');
    if(!list.length&&ST.done>=ALL_ST)head+='<p class="empty">Bu grafikda ishonchli natija bergan strategiya topilmadi. Boshqa taymfreymni sinab koʻring yoki turkumlardan tanlang.</p>';
  }else list=SINFO.filter(x=>x.cat===ST.cat).sort((a,b)=>b.pop-a.pop);
  box.innerHTML=head+(list.length?'<div class="slist">'+list.map(stRow).join('')+'</div>':q?'<p class="empty">«'+esc(ST.q)+'» topilmadi. Boshqa nom bilan qidiring.</p>':'');
}
const progHTML=()=>'<div class="lprog"><p><b>AI strategiyalarni sinamoqda</b><span class="num">'+ST.done+' / '+ALL_ST+'</span></p><div class="pbar"><i style="width:'+(ST.done/ALL_ST*100)+'%"></i></div></div>';

/* ---------- analysis cards ---------- */
const pc=v=>Math.round(v*100)+'%';
function eqSVG(c,h){
  if(c.length<3)return '';const W=300,mx=Math.max(...c,0),mn=Math.min(...c,0),y=v=>h-3-(v-mn)/((mx-mn)||1)*(h-6),st=Math.max(1,Math.floor(c.length/220)),p=[];for(let i=0;i<c.length;i+=st)p.push((i/(c.length-1)*W).toFixed(1)+','+y(c[i]).toFixed(1));p.push(W+','+y(c[c.length-1]).toFixed(1));
  const col=c[c.length-1]>=0?UP:DN;return '<svg class="eqs" viewBox="0 0 '+W+' '+h+'" preserveAspectRatio="none" role="img" aria-label="Natija chizigʻi, R da"><path d="M0 '+y(0).toFixed(1)+'H'+W+'" stroke="#3a4250" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/><polyline points="'+p.join(' ')+'" fill="none" stroke="'+col+'" stroke-width="1.8" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>';
}
function statLine(r){const s=r.st;return s.n?s.n+' savdo · '+pc(s.wr)+' yutuq · PF '+(s.pf>=99?'∞':s.pf.toFixed(2)):'Tarixda signal topilmadi'}
function stCard(id){
  const x=S_BY[id],r=ST.res[id],s=stateOf(r),hid=ST.hide.has(id);
  let h='<article class="scard'+(id===ST.sel?' on':'')+'"><header><button type="button" class="shead" data-st-sel="'+id+'">'+thumb(x.pic)+'<span class="sn1"><b><i class="cdot" style="background:'+stColor(id)+'"></i>'+esc(x.name)+'</b><small>'+esc(x.by)+'</small></span></button>'+
    '<button type="button" class="ib" data-st-hide="'+id+'" aria-pressed="'+hid+'" aria-label="'+(hid?'Grafikda koʻrsatish':'Grafikda yashirish')+'"><svg class="ic sm"><use href="#'+(hid?'i-eyeoff':'i-eye')+'"/></svg></button><button type="button" class="ib" data-st-rm="'+id+'" aria-label="Olib tashlash"><svg class="ic sm"><use href="#i-x"/></svg></button></header>';
  if(!r)return h+'<p class="mute">Hisoblanmoqda…</p></article>';
  if(r.na)return h+'<p>Bu strategiya '+tfById(r.na).label+' yoki kichikroq grafikda ishlaydi.</p><button type="button" class="btn sm" data-tf="'+r.na+'">'+tfById(r.na).label+' ga oʻtish</button></article>';
  const t=r.open,c=(k,v,cl)=>'<div><span>'+k+'</span><b class="num '+(cl||'')+'">'+v+'</b></div>';
  h+='<p class="sstate '+s.c+'">'+esc(s.long)+'</p>';
  if(t){const tps=t.rrs?t.rrs.map(q=>t.ep+t.dir*q*t.risk):t.tp!=null?[t.tp]:[];
    h+='<div class="splan">'+c('Kirish',fmt(t.ep))+c('Stop',fmt(t.tsl!=null?t.tsl:t.sl),'dn')+(tps.length?tps.map((p,k)=>c(tps.length>1?'TP'+(k+1):'Maqsad',fmt(p),'up')).join(''):c('Chiqish',esc(x.tp.toLowerCase()),'mute sm'))+'</div>'}
  else{const l=r.trades[r.trades.length-1];if(l)h+='<p class="slast">Oxirgisi: '+SIDE(l.dir)+', '+dt(S.data[l.si].t)+' <b class="num '+(l.r>0?'up':'dn')+'">'+sn(l.r,1)+'R</b></p>'}
  const p=ST.net&&ST.net.p[id];
  if(p!=null&&(t||r.forming))h+='<p class="sai"><svg class="ic sm"><use href="#i-ai"/></svg>AI baholagan yutish ehtimoli <b class="num">'+pc(p)+'</b>'+(ST.net.useful?'':' <span class="mute">(bu grafikda ishonch past)</span>')+'</p>';
  h+='<div class="sstat"><span>'+statLine(r)+'</span>'+(r.st.n?'<b class="num '+(r.st.net>0?'up':'dn')+'">'+sn(r.st.net,1)+'R</b>':'')+'</div>'+eqSVG(r.st.curve,34)+
    (TRADER?'<div class="sbtns">'+(t?'<button type="button" class="btn sm gold" data-st-order="'+id+'">Demo savdo</button>':'')+'<button type="button" class="btn sm" data-st-bot="'+id+'">Robot qilish</button></div>':'')+
    '<details><summary>Qanday ishlaydi</summary><p>'+esc(x.d)+'</p><dl><dt>Kirish</dt><dd>'+esc(x.en)+'</dd><dt>Stop</dt><dd>'+esc(x.sl)+'</dd><dt>Maqsad</dt><dd>'+esc(x.tp)+'</dd></dl></details>';
  return h+'</article>';
}
function renderStratPanel(){
  const el=$('p-st');if(!el||el.hidden)return;
  if(S.mode==='tv'){el.innerHTML=tvNote();return}
  const keep=el.scrollTop,open=[...el.querySelectorAll('.scard')].map(a=>a.querySelector('details[open]')?a.querySelector('[data-st-sel]').dataset.stSel:null);
  const cards=ST.on.slice().sort((a,b)=>(b===ST.sel)-(a===ST.sel)),top=topStrats(6).filter(r=>!ST.on.includes(r.id)).slice(0,4);
  el.innerHTML='<div class="stw"><button type="button" class="btn gold" data-open="stDlg"><svg class="ic"><use href="#i-strat"/></svg>Strategiya tanlash</button>'+
    (cards.length?cards.map(stCard).join(''):'<p class="empty">Grafikda strategiya yoʻq. '+ALL_ST+' ta mashhur strategiyadan birini tanlang, signallari darhol grafikda chiqadi.</p>')+
    '<section class="stop"><h3>AI tanlovi · '+esc(S.m?S.m.sym:'')+' '+(S.tf?S.tf.label:'')+'</h3>'+(ST.done<ALL_ST?progHTML():top.length?'<div class="slist">'+top.map(r=>stRow(S_BY[r.id])).join('')+'</div>':'<p class="mute">Bu grafikda ishonchli natija bergan boshqa strategiya topilmadi.</p>')+'</section>'+
    '<p class="fine">R — bitta savdodagi risk. Natijalar tarixdagi '+(S.data.length||'')+' shamda, spred bilan hisoblangan. Oʻtmish natijasi kelajakni kafolatlamaydi, bu moliyaviy maslahat emas.</p></div>';
  for(const id of open)if(id){const d=[...el.querySelectorAll('.scard')].find(a=>a.querySelector('[data-st-sel]').dataset.stSel===id);if(d&&d.querySelector('details'))d.querySelector('details').open=true}
  el.scrollTop=keep;
}

/* ---------- AI ranking (worker) ---------- */
function rankStart(){
  if(S.mode!=='chart'||!S.data.length)return;
  if(ST.w&&ST.busy){ST.w.terminate();ST.w=null}
  const tok=++ST.tok;ST.busy=true;ST.done=0;ST.at=Date.now();
  if(!ST.w){try{ST.w=new Worker(BASE+'js/worker.js'+VER);ST.w.onerror=()=>{ST.busy=false;ST.w=null;rankLocal(ST.tok)}}catch(e){ST.w=null}}
  if(!ST.w){rankLocal(tok);return}
  ST.w.onmessage=e=>rankMsg(e.data);
  ST.w.postMessage({tok,sec:S.tf.sec,d:S.data,m:{id:S.m.id,cat:S.m.cat,dec:S.m.dec,spr:S.m.spr}});
}
function rankMsg(m){
  if(m.tok!==ST.tok)return;
  for(const r of m.rows||[]){ST.rank[r.id]=r;ST.done++}
  if(m.done){ST.busy=false;ST.done=ALL_ST;ST.net=m.net||null}
  rankRender(m.done);
}
/* shortcut: without worker support the ranking runs here in small steps and skips the network */
async function rankLocal(tok){
  const C=mkCtx(S.data,S.m,S.tf.sec);
  for(const x of SINFO){if(tok!==ST.tok)return;await wait(0);let r;try{r=evaluate(C,x.id)}catch(e){r={na:'xato'}}
    rankMsg({tok,rows:[r.na?{id:x.id,na:r.na}:{id:x.id,grade:r.grade,st:r.st,test:r.test,curve:r.st.curve,now:r.open?{dir:r.open.dir,ago:C.n-1-r.open.ei,sl:r.open.sl,tp:r.open.tp,ep:r.open.ep,r:r.open.r}:null}]})}
  rankMsg({tok,done:true});
}
function rankReset(){ST.tok++;ST.rank={};ST.net=null;ST.done=0;if(ST.w&&ST.busy){ST.w.terminate();ST.w=null}ST.busy=false}
let rankT=0;
function rankRender(done){
  const go=()=>{rankT=0;if($('stDlg').open&&(ST.cat==='ai'||done))renderLib();renderStratPanel();renderRank();if(done&&S.an){renderAI();renderSigLines()}};
  if(done){clearTimeout(rankT);go()}else if(!rankT)rankT=setTimeout(go,220);
}
function renderRank(){
  const el=$('p-rank');if(!el||el.hidden)return;
  if(S.mode==='tv'){el.innerHTML=tvNote();return}
  const L=rankRows().sort((a,b)=>b.grade-a.grade),good=L.filter(r=>r.st.net>0&&r.st.n>=5).length,na=SINFO.filter(x=>ST.rank[x.id]&&ST.rank[x.id].na).length,q=ST.net,keep=el.scrollTop;
  let h='<div class="rkw">';
  if(ST.done<ALL_ST)h+=progHTML();
  else h+='<div class="rksum"><p><b>'+esc(S.m.sym)+' '+S.tf.label+'</b>, oxirgi '+S.data.length+' sham: '+L.length+' strategiyadan '+good+' tasi foyda bilan chiqdi'+(na?', '+na+' tasi bu taymfreymga mos emas':'')+'.</p>'+
    '<p>'+(q?'Neyron tarmoq '+(q.train+q.test).toLocaleString('en-US').replace(',',' ')+' ta eski signalda oʻqidi. '+(q.useful?'Yangi maʼlumotda u tanlagan signallar oʻrtacha '+sn(q.top,2)+'R, qolganlari '+sn(q.rest,2)+'R berdi.':'Bu grafikda u barqaror qonuniyat topmadi, ehtimoliga tayanmang.'):'Neyron tarmoq uchun bu grafikda signal kam.')+'</p>'+
    (topStrats(3).length===3?'<button type="button" class="btn sm" data-st-top="3">Eng yaxshi 3 tasini grafikka qoʻy</button>':'')+'</div>';
  if(L.length)h+='<table class="rk"><thead><tr><th>Strategiya</th><th title="0–100, 50 — tasodif darajasi">Ball</th><th>Savdo</th><th>Yutuq</th><th>PF</th><th>Natija</th><th title="Oxirgi 30% shamlar">Yaqinda</th><th>Hozir</th><th></th></tr></thead><tbody>'+
    L.map(r=>{const x=S_BY[r.id],on=ST.on.includes(r.id),w=r.now;return '<tr'+(on?' class="on"':'')+'><td><button type="button" data-st-pick="'+r.id+'">'+thumb(x.pic)+'<span>'+esc(x.name)+'<small>'+SCAT_NAME[x.cat]+'</small></span></button></td><td class="num"><b class="'+gradeCls(r.grade)+'">'+r.grade+'</b></td><td class="num">'+r.st.n+'</td><td class="num">'+(r.st.n?pc(r.st.wr):'—')+'</td><td class="num">'+(r.st.n?r.st.pf>=99?'∞':r.st.pf.toFixed(2):'—')+'</td><td class="num '+(r.st.net>0?'up':r.st.n?'dn':'')+'">'+sn(r.st.net,1)+'R</td><td class="num '+(r.test.net>0?'up':r.test.n?'dn':'mute')+'">'+(r.test.n?sn(r.test.net,1)+'R':'—')+'</td><td>'+(w?'<span class="pill '+(w.dir>0?'up':'dn')+'">'+SIDE(w.dir)+(w.forming?'?':'')+'</span>':'<span class="mute">—</span>')+'</td>'+
      '<td><button type="button" class="sadd" data-st-add="'+r.id+'" aria-pressed="'+on+'"><svg class="ic p"><use href="#i-plus"/></svg><svg class="ic c"><use href="#i-check"/></svg></button></td></tr>'}).join('')+'</tbody></table>';
  el.innerHTML=h+'<p class="fine">Kirish keyingi sham ochilishida, spred hisobga olingan; bir shamda stop ham, maqsad ham tegsa, stop hisoblanadi. Koʻp strategiya sinalganda baʼzilari tasodifan yaxshi chiqadi, shuning uchun «Yaqinda» ustunini ham solishtiring.</p></div>';
  el.scrollTop=keep;markStrats();
}
/* detailed test of the selected strategy */
function renderTest(){
  const el=$('p-test');if(!el||el.hidden)return;
  if(S.mode==='tv'){el.innerHTML=tvNote();return}
  const id=ST.sel,r=ST.res[id];if(!id||!r){el.innerHTML='<p class="empty">Avval grafikka strategiya qoʻying, uning tarixdagi savdolari shu yerda chiqadi.</p>';return}
  const x=S_BY[id];if(r.na){el.innerHTML='<p class="empty">'+esc(x.name)+' '+tfById(r.na).label+' yoki kichikroq grafikda ishlaydi.</p>';return}
  const s=r.st,k=(l,v,c)=>'<div><span>'+l+'</span><b class="num '+(c||'')+'">'+v+'</b></div>',keep=el.scrollTop;
  el.innerHTML='<div class="tsw"><div><div class="tsh">'+thumb(x.pic)+'<span class="sn1"><b>'+esc(x.name)+'</b><small>'+esc(S.m.sym)+' · '+S.tf.label+' · '+day(S.data[0].t)+' – '+day(S.data[S.data.length-1].t)+'</small></span></div>'+
    (s.n?'<div class="kpi">'+k('Savdolar',s.n)+k('Yutuq',pc(s.wr))+k('Profit faktor',s.pf>=99?'∞':s.pf.toFixed(2),s.pf>=1?'up':'dn')+k('Natija',sn(s.net,1)+'R',s.net>0?'up':'dn')+k('Oxirgi 30%',r.test.n?sn(r.test.net,1)+'R':'—',r.test.net>0?'up':'dn')+k('Eng katta pasayish','−'+s.dd.toFixed(1)+'R')+'</div><div class="eq">'+eqSVG(s.curve,110)+'</div>':'<p class="mute">Bu grafikda signal chiqmagan.</p>')+'</div>'+
    '<div>'+(s.n?'<table class="tr"><thead><tr><th>Signal</th><th>Yoʻnalish</th><th>Kirish</th><th>Chiqish</th><th>Sabab</th><th>Natija</th></tr></thead><tbody>'+r.trades.slice(-60).reverse().map(t=>'<tr data-bar="'+t.si+'"><td class="num">'+dt(S.data[t.si].t)+'</td><td class="'+(t.dir>0?'up':'dn')+'">'+SIDE(t.dir)+'</td><td class="num">'+fmt(t.ep)+'</td><td class="num">'+fmt(t.xp)+'</td><td>'+({sl:'stop',tp:'maqsad',opp:'teskari signal',trail:'izli stop',rule:'qoida'}[t.why]||'')+'</td><td class="num '+(t.r>0?'up':'dn')+'">'+sn(t.r,1)+'R</td></tr>').join('')+'</tbody></table>':'')+'</div></div>';
  el.scrollTop=keep;
}

/* ---------- council: what all strategies say right now ---------- */
function council(){
  if(ST.done<ALL_ST)return null;
  const B=[],L=[];let s=0,w=0;
  for(const r of rankRows()){const p=r.now;if(!p||p.forming||r.st.n<8)continue;
    const k=(r.grade/100)**2*(p.ago<=3?1:p.ago<=15?.75:.45);s+=k*p.dir;w+=k;(p.dir>0?B:L).push(Object.assign({k},r))}
  const o=(a,b)=>b.k-a.k;return w?{v:s/w,buy:B.sort(o),sell:L.sort(o)}:null;
}

/* ---------- wiring ---------- */
function gotoBar(i){const sp=Math.round(clamp(($('chart').clientWidth||600)/16,30,90));chart.timeScale().setVisibleLogicalRange({from:i-sp,to:i+sp*.7})}
function initStrat(){
  $('stq').addEventListener('input',()=>{ST.q=$('stq').value;renderLib()});
  document.addEventListener('click',e=>{
    const f=s=>e.target.closest('['+s+']');let b;
    if(b=f('data-st-cat')){ST.cat=b.dataset.stCat;ST.q=$('stq').value='';renderLib();$('stList').scrollTop=0;return}
    if(b=f('data-st-add')){stratToggle(b.dataset.stAdd);return}
    if(b=f('data-st-pick')){const id=b.dataset.stPick;if(!ST.on.includes(id)&&!stratToggle(id))return;ST.sel=id;closeDlg('stDlg');stratRefresh();if(isPhone())setView('chart');else selTab('side','st');return}
    if(b=f('data-st-top')){const L=topStrats(+b.dataset.stTop);ST.on=L.map(r=>r.id).reverse();ST.hide.clear();ST.sel=L[0].id;store.set('strats',ST.on);stratRun(true);markStrats();closeDlg('stDlg');if(isPhone())setView('chart');toast('AI tanlagan '+L.length+' ta strategiya grafikda');return}
    if(b=f('data-st-rm')){stratToggle(b.dataset.stRm);return}
    if(b=f('data-st-hide')){const id=b.dataset.stHide;ST.hide.has(id)?ST.hide.delete(id):ST.hide.add(id);stratRefresh();return}
    if(b=f('data-st-sel')){const id=b.dataset.stSel,again=ST.sel===id;ST.sel=id;ST.hide.delete(id);const chip=b.closest('#schips');if(chip&&(again||!isPhone())){isPhone()?setView(TRADER?'ai':'strat'):0;selTab('side','st')}stratRefresh();if(!chip&&isPhone())setView('chart');return}
    if(b=f('data-bar')){gotoBar(+b.dataset.bar);if(isPhone())setView('chart')}
  });
}
