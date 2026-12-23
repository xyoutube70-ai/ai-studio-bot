'use strict';
/* Magnate FX · chart
   main series (6 chart types), indicator series and panes, Smart Money overlay,
   drawing tools (trend line, ray, horizontal line, rectangle, Fibonacci, long/short position, measure),
   signal and trade lines, backtest markers, TradingView widget for markets without our own data. */

const IND_DEF={
  ema:{on:true,a:20,b:50,c:200},sma:{on:false,n:50},bb:{on:false,n:20,k:2},vwap:{on:false},st:{on:false,n:10,k:3},psar:{on:false},vol:{on:true},
  rsi:{on:true,n:14},macd:{on:false},stoch:{on:false},atr:{on:false},adx:{on:false},
  str:{on:true},ob:{on:true},fvg:{on:true},lvl:{on:true},liq:{on:false},sig:{on:true},bt:{on:false},pos:{on:true}
};
const IND=(()=>{const s=store.get('ind',{}),o={};for(const k in IND_DEF)o[k]=Object.assign({},IND_DEF[k],s[k]||{});return o})();
const saveInd=()=>store.set('ind',IND);
const CTYPES=[['candles','Shamlar','i-candles'],['hollow','Ichi boʻsh shamlar','i-hollow'],['ha','Heikin Ashi','i-ha'],['bars','Barlar (OHLC)','i-bars'],['line','Chiziq','i-line'],['area','Maydon','i-area']];
let ctype=CTYPES.some(t=>t[0]===store.get('ctype'))?store.get('ctype'):'candles';
let chart=null,main=null,volS=null,ov=null,dw=null,mkr=null,sigLines=[],posLines=[],posKey='',IND_S=[],IC={};
const rgba=(hex,a)=>{const n=parseInt(hex.slice(1),16);return 'rgba('+(n>>16)+','+(n>>8&255)+','+(n&255)+','+a+')'};

/* ---------- Smart Money overlay (zones + structure segments) ---------- */
class Overlay{
  constructor(){
    this.zones=[];this.segs=[];this.req=null;const me=this;
    this.v1={zOrder:()=>'bottom',renderer:()=>({draw:t=>me.drawZones(t)})};
    this.v2={zOrder:()=>'top',renderer:()=>({draw:t=>me.drawSegs(t)})};
  }
  attached(p){this.chart=p.chart;this.series=p.series;this.req=p.requestUpdate}
  detached(){this.req=null}
  paneViews(){return[this.v1,this.v2]}
  set(z,s){this.zones=z;this.segs=s;if(this.req)this.req()}
  drawZones(target){
    if(!this.chart)return;const ts=this.chart.timeScale(),se=this.series;
    target.useBitmapCoordinateSpace(sc=>{
      const ctx=sc.context,hr=sc.horizontalPixelRatio,vr=sc.verticalPixelRatio,Wd=sc.bitmapSize.width;
      ctx.font=Math.round(11*vr)+'px Inter,system-ui,sans-serif';ctx.textBaseline='top';
      for(const z of this.zones){
        const x1=ts.timeToCoordinate(z.t1);if(x1==null)continue;
        const x2=z.t2!=null?ts.timeToCoordinate(z.t2):null;
        const y1=se.priceToCoordinate(z.top),y2=se.priceToCoordinate(z.bot);if(y1==null||y2==null)continue;
        const X1=Math.round(x1*hr),X2=x2==null?Wd:Math.round(x2*hr),Y1=Math.round(Math.min(y1,y2)*vr),Y2=Math.round(Math.max(y1,y2)*vr);
        if(X2<0)continue;
        ctx.fillStyle=z.fill;ctx.fillRect(X1,Y1,Math.max(1,X2-X1),Math.max(1,Y2-Y1));
        if(z.stroke){ctx.strokeStyle=z.stroke;ctx.lineWidth=Math.max(1,Math.round(hr));ctx.strokeRect(X1+.5,Y1+.5,Math.max(1,X2-X1)-1,Math.max(1,Y2-Y1)-1)}
        if(z.label&&Y2-Y1>9*vr){ctx.fillStyle=z.text;ctx.fillText(z.label,Math.max(X1,0)+5*hr,Y1+2*vr)}
      }
    });
  }
  drawSegs(target){
    if(!this.chart)return;const ts=this.chart.timeScale(),se=this.series;
    target.useBitmapCoordinateSpace(sc=>{
      const ctx=sc.context,hr=sc.horizontalPixelRatio,vr=sc.verticalPixelRatio,Wd=sc.bitmapSize.width;
      ctx.font='600 '+Math.round(10.5*vr)+'px Inter,system-ui,sans-serif';ctx.textBaseline='bottom';
      const used=[];
      for(const g of this.segs){
        const y=se.priceToCoordinate(g.p);if(y==null)continue;
        let X1=0,X2=Wd;
        if(!g.full){const x1=ts.timeToCoordinate(g.t1),x2=ts.timeToCoordinate(g.t2);if(x1==null||x2==null)continue;X1=Math.round(x1*hr);X2=Math.round(x2*hr)}
        const Y=Math.round(y*vr)+.5;
        ctx.strokeStyle=g.color;ctx.lineWidth=Math.max(1,Math.round(hr));ctx.setLineDash((g.dash||[]).map(v=>v*hr));
        ctx.beginPath();ctx.moveTo(X1,Y);ctx.lineTo(X2,Y);ctx.stroke();ctx.setLineDash([]);
        if(g.label){
          ctx.fillStyle=g.text||g.color;
          if(g.full){
            if(used.some(u=>Math.abs(u-Y)<13*vr))continue;used.push(Y);
            ctx.textAlign='right';ctx.fillText(g.label,Wd-8*hr,Y-2*vr);
          }else{ctx.textAlign='center';ctx.fillText(g.label,(X1+X2)/2,Y-2*vr)}
        }
      }
      ctx.textAlign='left';
    });
  }
}

/* ---------- chart setup ---------- */
function initChart(){
  const LC=LightweightCharts;
  chart=LC.createChart($('chart'),{
    autoSize:true,
    layout:{background:{type:LC.ColorType.Solid,color:'#0f1217'},textColor:'#8b93a5',fontFamily:'Inter,system-ui,sans-serif',fontSize:12,attributionLogo:true,
      panes:{separatorColor:'#232934',separatorHoverColor:'rgba(226,181,92,.25)',enableResize:true}},
    grid:{vertLines:{color:'rgba(255,255,255,.035)'},horzLines:{color:'rgba(255,255,255,.035)'}},
    rightPriceScale:{borderColor:'#232934'},
    timeScale:{borderColor:'#232934',timeVisible:true,secondsVisible:false,rightOffset:8},
    crosshair:{mode:LC.CrosshairMode.Normal,
      vertLine:{color:'rgba(226,181,92,.35)',labelBackgroundColor:'#2a303c'},
      horzLine:{color:'rgba(226,181,92,.35)',labelBackgroundColor:'#2a303c'}},
    localization:{locale:'en-US'}
  });
  volS=chart.addSeries(LC.HistogramSeries,{priceScaleId:'vol',priceFormat:{type:'volume'},lastValueVisible:false,priceLineVisible:false});
  chart.priceScale('vol').applyOptions({scaleMargins:{top:.86,bottom:0}});
  ov=new Overlay();dw=new Drawings();
  makeMain();rebuildInd();
  chart.subscribeCrosshairMove(p=>legend(p&&p.time!=null?p:null));
  dwInit();
}
function makeMain(){
  const LC=LightweightCharts;
  if(main){try{main.detachPrimitive(ov)}catch(e){}try{main.detachPrimitive(dw)}catch(e){}chart.removeSeries(main);main=null}
  const base={priceLineColor:'#8b93a5',priceLineStyle:LC.LineStyle.Dashed};
  if(ctype==='line')main=chart.addSeries(LC.LineSeries,Object.assign({color:'#e9ebf0',lineWidth:2},base));
  else if(ctype==='area')main=chart.addSeries(LC.AreaSeries,Object.assign({lineColor:GOLD,topColor:'rgba(226,181,92,.26)',bottomColor:'rgba(226,181,92,0)',lineWidth:2},base));
  else if(ctype==='bars')main=chart.addSeries(LC.BarSeries,Object.assign({upColor:UP,downColor:DN,thinBars:false},base));
  else{
    const hollow=ctype==='hollow';
    main=chart.addSeries(LC.CandlestickSeries,Object.assign({upColor:hollow?'rgba(0,0,0,0)':UP,downColor:DN,borderUpColor:UP,borderDownColor:DN,wickUpColor:UP,wickDownColor:DN},base));
  }
  main.attachPrimitive(ov);main.attachPrimitive(dw);
  mkr=LC.createSeriesMarkers(main,[]);
  sigLines=[];posLines=[];posKey='';S.sigKey='';
  if(S.m)priceFormat();
}
function setChartType(t){
  ctype=t;store.set('ctype',t);
  for(const u of document.querySelectorAll('[data-typeic]'))u.setAttribute('href','#'+CTYPES.find(x=>x[0]===t)[2]);
  makeMain();rebuildInd();
  if(S.data.length&&S.A){renderAll();renderSigLines();renderPosLines();renderMarkers()}
}
function pfOf(m){const d=m&&m.dec!=null?m.dec:2;return{type:'price',precision:d,minMove:1/10**d}}
function priceFormat(){
  const pf=pfOf(S.m);main.applyOptions({priceFormat:pf});
  for(const x of IND_S)if(x.pane===0||x.pf)x.s.applyOptions({priceFormat:pf});
}

/* ---------- indicators ---------- */
function rebuildInd(){
  const LC=LightweightCharts;
  for(const x of IND_S)chart.removeSeries(x.s);IND_S=[];
  const pf=pfOf(S.m),p1={type:'price',precision:1,minMove:.1};
  const line=(get,color,w,pane,extra)=>{
    const s=chart.addSeries(LC.LineSeries,Object.assign({color,lineWidth:w||1,lastValueVisible:false,priceLineVisible:false,crosshairMarkerVisible:false},
      pane?{}:{autoscaleInfoProvider:()=>null,priceFormat:pf},extra||{}),pane||0);
    IND_S.push({s,get,pane:pane||0});return s;
  };
  const lvl=(s,price,col)=>s.createPriceLine({price,color:col,lineWidth:1,lineStyle:LC.LineStyle.Dashed,axisLabelVisible:false});
  if(IND.ema.on){line(i=>IC.e1[i],BLUE,1);line(i=>IC.e2[i],VIO,1);line(i=>IC.e3[i],'rgba(233,235,240,.6)',2)}
  if(IND.sma.on)line(i=>IC.sma[i],'#f0a35c',1);
  if(IND.bb.on){line(i=>IC.bb.up[i],'rgba(77,141,255,.75)',1);line(i=>IC.bb.m[i],'rgba(77,141,255,.45)',1,0,{lineStyle:LC.LineStyle.Dashed});line(i=>IC.bb.lo[i],'rgba(77,141,255,.75)',1)}
  if(IND.vwap.on)line(i=>IC.vwap[i],'#e2b55c',1.5);
  if(IND.st.on){line(i=>IC.st.dir[i]===1?IC.st.line[i]:undefined,UP,2);line(i=>IC.st.dir[i]===-1?IC.st.line[i]:undefined,DN,2)}
  if(IND.psar.on)line(i=>IC.psar[i],'#c9ced8',1,0,{lineVisible:false,pointMarkersVisible:true,pointMarkersRadius:1.6});
  let pane=0;
  if(IND.rsi.on){pane++;const s=line(i=>IC.rsi[i],VIO,1.5,pane,{priceFormat:p1,lastValueVisible:true});lvl(s,70,'rgba(239,79,89,.5)');lvl(s,30,'rgba(31,194,139,.5)')}
  if(IND.macd.on){pane++;const md=S.m&&S.m.dec!=null?Math.min(S.m.dec+1,5):3,mf={type:'price',precision:md,minMove:1/10**md};
    const h=chart.addSeries(LC.HistogramSeries,{priceLineVisible:false,lastValueVisible:false,priceFormat:mf},pane);IND_S.push({s:h,hist:true,get:i=>IC.macd.hist[i],pane});
    line(i=>IC.macd.line[i],BLUE,1,pane,{priceFormat:mf});line(i=>IC.macd.sig[i],GOLD,1,pane,{priceFormat:mf})}
  if(IND.stoch.on){pane++;const s=line(i=>IC.sto.k[i],BLUE,1.5,pane,{priceFormat:p1,lastValueVisible:true});line(i=>IC.sto.d[i],GOLD,1,pane,{priceFormat:p1});lvl(s,80,'rgba(239,79,89,.5)');lvl(s,20,'rgba(31,194,139,.5)')}
  if(IND.atr.on){pane++;const s=line(i=>IC.atr[i],'#f0a35c',1.5,pane,{priceFormat:pf,lastValueVisible:true});IND_S[IND_S.length-1].pf=true;void s}
  if(IND.adx.on){pane++;const s=line(i=>IC.adx[i],'#e9ebf0',1.5,pane,{priceFormat:p1,lastValueVisible:true});lvl(s,25,'rgba(226,181,92,.5)')}
  const panes=chart.panes();
  panes.forEach((p,i)=>p.setStretchFactor(i===0?(panes.length>2?2.6:3.2):1));
  volS.applyOptions({visible:IND.vol.on});
  if(S.data.length&&S.A)renderInd(true);
}
function computeInd(){
  const d=S.data,I=S.A.I;IC={};
  if(IND.ema.on){IC.e1=ema(I.c,IND.ema.a);IC.e2=ema(I.c,IND.ema.b);IC.e3=ema(I.c,IND.ema.c)}
  if(IND.sma.on)IC.sma=sma(I.c,IND.sma.n);
  if(IND.bb.on)IC.bb=bands(I.c,IND.bb.n,IND.bb.k);
  if(IND.vwap.on)IC.vwap=S.tf.sec<86400?vwap(d):new Array(d.length).fill(null);
  if(IND.st.on)IC.st=supertrend(I.h,I.l,I.c,IND.st.n,IND.st.k);
  if(IND.psar.on)IC.psar=psar(I.h,I.l,.02,.2);
  if(IND.rsi.on)IC.rsi=IND.rsi.n===14?I.rsi:rsi(I.c,IND.rsi.n);
  if(IND.macd.on)IC.macd=I.macd;
  if(IND.stoch.on)IC.sto=I.sto;
  if(IND.atr.on)IC.atr=I.atr;
  if(IND.adx.on)IC.adx=I.adx;
}
const tAt=i=>S.data[i].t+TZ;
function pointOf(x,i){
  const v=x.get(i);
  if(v===undefined)return{time:tAt(i)};
  if(v==null||!isFinite(v))return null;
  if(x.hist){const pv=i>0?x.get(i-1):null;return{time:tAt(i),value:v,color:v>=0?(pv!=null&&v<pv?'rgba(31,194,139,.45)':'rgba(31,194,139,.85)'):(pv!=null&&v>pv?'rgba(239,79,89,.45)':'rgba(239,79,89,.85)')}}
  return{time:tAt(i),value:v};
}
function renderInd(full,from){
  computeInd();
  for(const x of IND_S){
    if(full){const arr=[];for(let i=0;i<S.data.length;i++){const p=pointOf(x,i);if(p)arr.push(p)}x.s.setData(arr)}
    else for(let i=Math.max(0,from);i<S.data.length;i++){const p=pointOf(x,i);if(p)x.s.update(p)}
  }
}

/* ---------- render ---------- */
function mainRows(){
  const d=ctype==='ha'?heikin(S.data):S.data;
  if(ctype==='line'||ctype==='area')return d.map(x=>({time:x.t+TZ,value:x.c}));
  return d.map(x=>({time:x.t+TZ,open:x.o,high:x.h,low:x.l,close:x.c}));
}
const volRow=x=>({time:x.t+TZ,value:x.v,color:x.c>=x.o?'rgba(31,194,139,.26)':'rgba(239,79,89,.26)'});
function renderAll(){
  main.setData(mainRows());
  volS.setData(S.data.map(volRow));
  renderInd(true);renderOverlay();dw.update();
}
function renderTail(from){
  const rows=mainRows(),f=Math.max(0,from);
  for(let i=f;i<rows.length;i++){main.update(rows[i]);volS.update(volRow(S.data[i]))}
  renderInd(false,f);renderOverlay();dw.update();
}
function renderOverlay(){
  const A=S.A,zones=[],segs=[];
  if(!A||S.mode!=='chart'){ov.set([],[]);return}
  const T=i=>S.data[i].t+TZ;
  if(IND.ob.on){
    const act=A.st.obs.filter(o=>o.end==null);
    for(const o of act.filter(o=>o.dir>0).slice(-3).concat(act.filter(o=>o.dir<0).slice(-3)))
      zones.push({t1:T(o.i),t2:null,top:o.top,bot:o.bot,fill:o.dir>0?'rgba(31,194,139,.11)':'rgba(239,79,89,.11)',stroke:o.dir>0?'rgba(31,194,139,.38)':'rgba(239,79,89,.38)',label:o.dir>0?'OB ↑':'OB ↓',text:o.dir>0?'#5ad9aa':'#f6858c'});
  }
  if(IND.fvg.on){
    const act=A.fvg.filter(g=>g.end==null);
    for(const g of act.filter(g=>g.dir>0).slice(-4).concat(act.filter(g=>g.dir<0).slice(-4)))
      zones.push({t1:T(g.i),t2:null,top:g.top,bot:g.bot,fill:g.dir>0?'rgba(77,141,255,.1)':'rgba(226,181,92,.1)',label:'FVG',text:g.dir>0?'#8fb6ff':'#f0cf80'});
  }
  if(IND.str.on)for(const e of A.st.events.slice(-10))segs.push({t1:T(e.pi),t2:T(e.bi),p:e.p,color:e.dir>0?'rgba(31,194,139,.85)':'rgba(239,79,89,.85)',dash:e.type==='BOS'?[5,4]:[],label:e.type});
  if(IND.lvl.on&&S.an){
    const lv=S.an.lv;
    lv.above.forEach((x,k)=>segs.push({full:true,p:x.p,color:'rgba(233,235,240,.28)',text:'rgba(233,235,240,.7)',dash:[2,5],label:'R'+(k+1)+'  '+fmt(x.p)}));
    lv.below.forEach((x,k)=>segs.push({full:true,p:x.p,color:'rgba(233,235,240,.28)',text:'rgba(233,235,240,.7)',dash:[2,5],label:'S'+(k+1)+'  '+fmt(x.p)}));
  }
  if(IND.liq.on&&S.an){
    const q=S.an.liq;
    if(q.above)segs.push({full:true,p:q.above.p,color:'rgba(226,181,92,.6)',text:'#f0cf80',dash:[7,4],label:'Likvidlik EQH  '+fmt(q.above.p)});
    if(q.below)segs.push({full:true,p:q.below.p,color:'rgba(226,181,92,.6)',text:'#f0cf80',dash:[7,4],label:'Likvidlik EQL  '+fmt(q.below.p)});
  }
  ov.set(zones,segs);
}
function renderSigLines(){
  const g=S.sig,on=IND.sig.on&&S.mode==='chart';
  const key=g&&g.dir?[g.dir,g.entry,g.sl].map(v=>Number(v).toFixed(S.m.dec)).join('|')+on:'0'+on;
  if(key===S.sigKey)return;S.sigKey=key;
  for(const l of sigLines)main.removePriceLine(l);sigLines=[];
  if(!on||!g||!g.dir)return;
  const LS=LightweightCharts.LineStyle;
  const add=(price,color,title,style)=>sigLines.push(main.createPriceLine({price,color,title,lineWidth:1,lineStyle:style,axisLabelVisible:true}));
  add(g.sl,DN,'SL',LS.Solid);
  g.tp.forEach((p,k)=>add(p,UP,'TP'+(k+1),LS.Dashed));
  add(g.entry,'#e9ebf0','Signal',LS.Dotted);
}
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
function renderMarkers(){
  if(!mkr)return;
  if(!IND.bt.on||!S.bt||!S.bt.trades||S.mode!=='chart'){mkr.setMarkers([]);return}
  const T=i=>S.data[i].t+TZ,m=[];
  for(const t of S.bt.trades.slice(-60)){
    m.push({time:T(t.ei),position:t.dir>0?'belowBar':'aboveBar',shape:t.dir>0?'arrowUp':'arrowDown',color:t.dir>0?UP:DN,text:t.dir>0?'B':'S'});
    if(t.xi!=null)m.push({time:T(t.xi),position:'inBar',shape:'circle',color:t.r>0?UP:DN,size:.6});
  }
  m.sort((a,b)=>a.time-b.time);mkr.setMarkers(m);
}
function legend(p){
  const el=$('legend');if(!S.data.length||!S.A||S.mode!=='chart'){el.innerHTML='';return}
  let i=S.data.length-1;
  if(p){const t=p.time-TZ;let lo=0,hi=S.data.length-1;while(lo<hi){const mid=(lo+hi+1)>>1;if(S.data[mid].t<=t)lo=mid;else hi=mid-1}i=lo}
  const x=S.data[i],pv=S.data[i-1]||x,ch=x.c-pv.c,cp=pv.c?ch/pv.c*100:0,c=ch>=0?'up':'dn';
  let h='<div class="lg1"><b>'+esc(S.m.sym)+'</b><span class="mute">'+S.tf.label+' · '+esc(S.src)+'</span></div>'+
    '<div class="lg2 num"><span>O <b>'+fmt(x.o)+'</b></span><span>H <b>'+fmt(x.h)+'</b></span><span>L <b>'+fmt(x.l)+'</b></span><span>C <b class="'+c+'">'+fmt(x.c)+'</b></span><span class="'+c+'">'+sfmt(ch)+' ('+pct(cp)+')</span></div>';
  const iv=[];
  if(IND.ema.on&&IC.e1)[['a','e1',BLUE],['b','e2',VIO],['c','e3','#c3c8d2']].forEach(([k,f,col])=>{if(IC[f][i]!=null)iv.push('<span>EMA '+IND.ema[k]+' <b style="color:'+col+'">'+fmt(IC[f][i])+'</b></span>')});
  if(IND.sma.on&&IC.sma&&IC.sma[i]!=null)iv.push('<span>SMA '+IND.sma.n+' <b style="color:#f0a35c">'+fmt(IC.sma[i])+'</b></span>');
  if(IND.vwap.on&&IC.vwap&&IC.vwap[i]!=null)iv.push('<span>VWAP <b style="color:'+GOLD+'">'+fmt(IC.vwap[i])+'</b></span>');
  if(IND.st.on&&IC.st&&IC.st.line[i]!=null)iv.push('<span>Supertrend <b class="'+(IC.st.dir[i]>0?'up':'dn')+'">'+fmt(IC.st.line[i])+'</b></span>');
  if(iv.length)h+='<div class="lg3 num">'+iv.join('')+'</div>';
  el.innerHTML=h;
}
function fitView(){
  const n=S.data.length,w=$('chart').clientWidth||600,bars=clamp(Math.round(w/7.5),50,220);
  chart.timeScale().setVisibleLogicalRange({from:n-bars,to:n+5});
}

/* ---------- TradingView widget (markets without our own data feed) ---------- */
function showTV(m){
  $('chart').hidden=true;const box=$('tv');box.hidden=false;box.textContent='';
  const ph=document.createElement('div');ph.className='tvload';ph.innerHTML='<div class="spin"></div><p>TradingView grafigi yuklanmoqda…</p>';box.appendChild(ph);
  const wrap=document.createElement('div');wrap.className='tradingview-widget-container';wrap.style.cssText='height:100%;width:100%';
  const inner=document.createElement('div');inner.className='tradingview-widget-container__widget';inner.style.cssText='height:100%;width:100%';
  wrap.appendChild(inner);
  const sc=document.createElement('script');sc.src='https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';sc.async=true;
  let tz='Etc/UTC';try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||tz}catch(e){}
  sc.textContent=JSON.stringify({autosize:true,symbol:m.tv,interval:S.tf.tv,timezone:tz,theme:'dark',style:'1',locale:'ru',
    backgroundColor:'#0f1217',gridColor:'rgba(255,255,255,0.04)',allow_symbol_change:false,calendar:false,hide_volume:false,support_host:'https://www.tradingview.com'});
  wrap.appendChild(sc);box.appendChild(wrap);
}
function hideTV(){const box=$('tv');if(!box.hidden){box.hidden=true;box.textContent=''}$('chart').hidden=false}

/* ---------- drawings ---------- */
const DW_TOOLS=[['cursor','Kursor','i-cursor'],['trend','Trend chizigʻi','i-trend'],['ray','Nur','i-ray'],['hline','Gorizontal chiziq','i-hline'],
  ['rect','Toʻrtburchak','i-rect'],['fib','Fibonachchi','i-fib'],['long','Long pozitsiya','i-long'],['short','Short pozitsiya','i-short'],['measure','Oʻlchash','i-measure']];
const DW_NAME=Object.fromEntries(DW_TOOLS.map(x=>[x[0],x[1]]));
const DW_COLORS=['#4d8dff','#e2b55c','#1fc28b','#ef4f59','#e9ebf0'];
const FIB=[0,.236,.382,.5,.618,.786,1],FIB_COL=['#8b93a5','#ef4f59','#f0a35c','#1fc28b','#26b5a6','#4d8dff','#8b93a5'];
const DW={tool:'cursor',list:[],sel:null,draft:null,drag:null,start:null,moved:false,magnet:store.get('magnet',true),hide:store.get('dwhide',false)};
const dwId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
function t2L(t){
  const d=S.data,n=d.length,s=S.tf.sec;if(!n)return 0;
  if(t<=d[0].t)return(t-d[0].t)/s;
  if(t>=d[n-1].t)return n-1+(t-d[n-1].t)/s;
  let lo=0,hi=n-1;while(hi-lo>1){const m=(lo+hi)>>1;if(d[m].t<=t)lo=m;else hi=m}
  return lo+(t-d[lo].t)/(d[hi].t-d[lo].t);
}
function L2t(L){
  const d=S.data,n=d.length,s=S.tf.sec;
  if(L<=0)return d[0].t+L*s;
  if(L>=n-1)return d[n-1].t+(L-(n-1))*s;
  const i=Math.floor(L),f=L-i;return d[i].t+f*(d[i+1].t-d[i].t);
}
function dwXY(pt){
  const x=chart.timeScale().logicalToCoordinate(t2L(pt.t)),y=main.priceToCoordinate(pt.p);
  return x==null||y==null?null:{x,y};
}
class Drawings{
  constructor(){this.req=null;const me=this;this.v={zOrder:()=>'top',renderer:()=>({draw:t=>me.draw(t)})}}
  attached(p){this.req=p.requestUpdate}
  detached(){this.req=null}
  paneViews(){return[this.v]}
  update(){if(this.req)this.req()}
  draw(target){
    if(!S.data.length||S.mode!=='chart')return;
    target.useMediaCoordinateSpace(sc=>{
      const ctx=sc.context,W=sc.mediaSize.width;
      const list=DW.hide?[]:DW.list.slice();if(DW.draft)list.push(DW.draft);
      for(const d of list){try{drawShape(ctx,d,W,d===DW.draft||d.id===DW.sel)}catch(e){}}
    });
  }
}
function rayEnd(A,B,W){
  const dx=B.x-A.x,dy=B.y-A.y;if(Math.abs(dx)<1e-6)return{x:A.x,y:dy>0?1e5:-1e5};
  const tx=(dx>0?W+50:-50)-A.x,k=tx/dx;return{x:A.x+dx*k,y:A.y+dy*k};
}
function posGeom(d){
  const A=dwXY(d.a);if(!A)return null;
  const dir=d.type==='long'?1:-1,m=S.m,a=S.an?S.an.atr:d.a.p*.003;
  let risk=d.b?Math.abs(d.a.p-d.b.p):0;if(!(risk>0))risk=a*1.5;
  const rr=d.rr||2,sl=d.a.p-dir*risk,tp=d.a.p+dir*rr*risk;
  let x2=d.b?chart.timeScale().logicalToCoordinate(t2L(d.b.t)):null;
  if(x2==null||x2<A.x+24)x2=A.x+Math.max(120,chart.timeScale().width()*.18);
  return{A,dir,risk,rr,sl,tp,x1:A.x,x2,ye:A.y,ys:main.priceToCoordinate(sl),yt:main.priceToCoordinate(tp),m};
}
function label(ctx,text,x,y,bg,fg,align){
  ctx.font='600 11px Inter,system-ui,sans-serif';
  const w=ctx.measureText(text).width+12,h=18;let X=align==='center'?x-w/2:align==='right'?x-w:x;
  ctx.fillStyle=bg;ctx.beginPath();if(ctx.roundRect)ctx.roundRect(X,y-h/2,w,h,4);else ctx.rect(X,y-h/2,w,h);ctx.fill();
  ctx.fillStyle=fg;ctx.textBaseline='middle';ctx.textAlign='left';ctx.fillText(text,X+6,y+.5);
}
function handle(ctx,p,col){ctx.beginPath();ctx.arc(p.x,p.y,5,0,Math.PI*2);ctx.fillStyle='#0f1217';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle=col;ctx.stroke()}
function drawShape(ctx,d,W,sel){
  const col=d.color||DW_COLORS[0],A=dwXY(d.a);if(!A)return;
  const B=d.b?dwXY(d.b):null;
  ctx.save();ctx.lineWidth=sel?2:1.6;ctx.strokeStyle=col;ctx.lineCap='round';
  const dec=S.m.dec;
  switch(d.type){
    case 'trend':ctx.beginPath();ctx.moveTo(A.x,A.y);ctx.lineTo(B.x,B.y);ctx.stroke();break;
    case 'ray':{const E=rayEnd(A,B,W);ctx.beginPath();ctx.moveTo(A.x,A.y);ctx.lineTo(E.x,E.y);ctx.stroke();break}
    case 'hline':ctx.beginPath();ctx.moveTo(0,A.y);ctx.lineTo(W,A.y);ctx.stroke();label(ctx,fmt(d.a.p,dec),W-6,A.y,col,'#0f1217','right');break;
    case 'rect':{const x=Math.min(A.x,B.x),y=Math.min(A.y,B.y),w=Math.abs(B.x-A.x),h=Math.abs(B.y-A.y);
      ctx.fillStyle=rgba(col,.12);ctx.fillRect(x,y,w,h);ctx.strokeRect(x,y,w,h);break}
    case 'fib':{const x1=Math.min(A.x,B.x),x2=Math.max(Math.max(A.x,B.x),x1+140);
      FIB.forEach((lv,k)=>{const p=d.b.p-(d.b.p-d.a.p)*lv,y=main.priceToCoordinate(p);if(y==null)return;
        if(k<FIB.length-1){const p2=d.b.p-(d.b.p-d.a.p)*FIB[k+1],y2=main.priceToCoordinate(p2);if(y2!=null){ctx.fillStyle=rgba(FIB_COL[k+1],.07);ctx.fillRect(x1,Math.min(y,y2),x2-x1,Math.abs(y2-y))}}
        ctx.strokeStyle=FIB_COL[k];ctx.lineWidth=sel?1.6:1.2;ctx.beginPath();ctx.moveTo(x1,y);ctx.lineTo(x2,y);ctx.stroke();
        ctx.fillStyle=FIB_COL[k];ctx.font='600 11px Inter,system-ui,sans-serif';ctx.textBaseline='bottom';ctx.textAlign='left';
        ctx.fillText(lv+' ('+fmt(p,dec)+')',x1+4,y-2)});
      ctx.strokeStyle=rgba(col,.5);ctx.setLineDash([4,4]);ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(A.x,A.y);ctx.lineTo(B.x,B.y);ctx.stroke();ctx.setLineDash([]);break}
    case 'long':case 'short':{const g=posGeom(d);if(!g||g.ys==null||g.yt==null)break;
      const w=g.x2-g.x1;
      ctx.fillStyle='rgba(239,79,89,.16)';ctx.fillRect(g.x1,Math.min(g.ye,g.ys),w,Math.abs(g.ys-g.ye));
      ctx.fillStyle='rgba(31,194,139,.16)';ctx.fillRect(g.x1,Math.min(g.ye,g.yt),w,Math.abs(g.yt-g.ye));
      ctx.strokeStyle='#e9ebf0';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(g.x1,g.ye);ctx.lineTo(g.x2,g.ye);ctx.stroke();
      const pc=v=>(v/d.a.p*100).toFixed(2)+'%';
      const st=accStats(),qm=g.m,perLot=g.risk*qm.cs*conv(qm,d.a.p),lot=perLot>0?Math.floor(st.eq*.01/perLot*100)/100:0;
      label(ctx,'TP '+fmt(g.tp,dec)+'  +'+pc(g.rr*g.risk)+'  ·  '+g.rr+'R',(g.x1+g.x2)/2,g.yt+(g.dir>0?-11:11),'rgba(31,194,139,.92)','#04231a','center');
      label(ctx,'SL '+fmt(g.sl,dec)+'  −'+pc(g.risk)+(lot>0?'  ·  1% risk: '+lot.toFixed(2)+' lot':''),(g.x1+g.x2)/2,g.ys+(g.dir>0?11:-11),'rgba(239,79,89,.92)','#2a0507','center');
      label(ctx,(g.dir>0?'LONG ':'SHORT ')+fmt(d.a.p,dec),g.x1+4,g.ye,'#e9ebf0','#0f1217','left');
      if(sel){handle(ctx,{x:g.x1,y:g.ye},col);handle(ctx,{x:g.x2,y:g.ys},col)}
      ctx.restore();return}
    case 'measure':{const x=Math.min(A.x,B.x),y=Math.min(A.y,B.y),w=Math.abs(B.x-A.x),h=Math.abs(B.y-A.y),up=d.b.p>=d.a.p,c=up?BLUE:DN;
      ctx.fillStyle=rgba(c,.14);ctx.fillRect(x,y,w,h);ctx.strokeStyle=rgba(c,.7);ctx.strokeRect(x,y,w,h);
      const dp=d.b.p-d.a.p,bars=Math.round(t2L(d.b.t)-t2L(d.a.t));
      label(ctx,sfmt(dp,dec)+'  ('+pct(dp/d.a.p*100)+')  ·  '+Math.abs(bars)+' sham',x+w/2,up?y-12:y+h+12,rgba(c,.92),'#ffffff','center');break}
  }
  if(sel){handle(ctx,A,col);if(B&&d.type!=='hline')handle(ctx,B,col)}
  ctx.restore();
}
function segDist(px,py,A,B){
  const dx=B.x-A.x,dy=B.y-A.y,l2=dx*dx+dy*dy;let t=l2?((px-A.x)*dx+(py-A.y)*dy)/l2:0;t=clamp(t,0,1);
  return Math.hypot(px-(A.x+t*dx),py-(A.y+t*dy));
}
function hitShape(d,x,y){
  const A=dwXY(d.a);if(!A)return false;const B=d.b?dwXY(d.b):null,tol=8,W=chart.timeScale().width();
  const inBox=(x1,y1,x2,y2)=>x>=Math.min(x1,x2)-tol&&x<=Math.max(x1,x2)+tol&&y>=Math.min(y1,y2)-tol&&y<=Math.max(y1,y2)+tol;
  switch(d.type){
    case 'trend':return B&&segDist(x,y,A,B)<tol;
    case 'ray':return B&&segDist(x,y,A,rayEnd(A,B,W))<tol;
    case 'hline':return Math.abs(y-A.y)<tol;
    case 'rect':case 'measure':return B&&inBox(A.x,A.y,B.x,B.y);
    case 'fib':{if(!B)return false;const x1=Math.min(A.x,B.x),x2=Math.max(Math.max(A.x,B.x),x1+140);if(x<x1-tol||x>x2+tol)return false;
      return FIB.some(lv=>{const yy=main.priceToCoordinate(d.b.p-(d.b.p-d.a.p)*lv);return yy!=null&&Math.abs(y-yy)<tol})}
    case 'long':case 'short':{const g=posGeom(d);return g&&g.ys!=null&&g.yt!=null&&inBox(g.x1,g.ys,g.x2,g.yt)}
  }
  return false;
}
function dwHit(x,y){
  if(DW.hide)return null;
  const sel=DW.list.find(d=>d.id===DW.sel);
  if(sel){
    if(sel.type==='long'||sel.type==='short'){const g=posGeom(sel);if(g){if(Math.hypot(x-g.x1,y-g.ye)<12)return{d:sel,h:'a'};if(g.ys!=null&&Math.hypot(x-g.x2,y-g.ys)<12)return{d:sel,h:'b'}}}
    else{const A=dwXY(sel.a),B=sel.b?dwXY(sel.b):null;if(A&&Math.hypot(x-A.x,y-A.y)<12)return{d:sel,h:'a'};if(B&&sel.type!=='hline'&&Math.hypot(x-B.x,y-B.y)<12)return{d:sel,h:'b'}}
  }
  for(let k=DW.list.length-1;k>=0;k--)if(hitShape(DW.list[k],x,y))return{d:DW.list[k],h:null};
  return null;
}
function toPoint(p){
  const ts=chart.timeScale();let L=ts.coordinateToLogical(p.x),P=main.coordinateToPrice(p.y);
  const n=S.data.length;if(L==null)L=n-1;if(P==null)P=S.data[n-1].c;
  if(DW.magnet){
    const i=Math.round(L);
    if(i>=0&&i<n){const b=S.data[i];let best=null,bd=1e9;for(const v of[b.o,b.h,b.l,b.c]){const y=main.priceToCoordinate(v);if(y==null)continue;const dd=Math.abs(y-p.y);if(dd<bd){bd=dd;best=v}}if(bd<18){P=best;L=i}}
  }
  return{t:L2t(L),p:P};
}
function lockChart(on){chart.applyOptions({handleScroll:!on,handleScale:!on});$('chart').style.touchAction=on?'none':''}
function setTool(t){
  DW.tool=t;DW.draft=null;
  for(const b of document.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b.dataset.tool===t));
  $('chart').classList.toggle('drawing',t!=='cursor');
  lockChart(t!=='cursor');
  if(t!=='cursor'){DW.sel=null;showDwBar()}
  if(dw)dw.update();
}
function dwLoad(){DW.list=store.get('dw.'+S.m.id,[]);DW.sel=null;DW.draft=null;DW.drag=null;showDwBar();if(dw)dw.update()}
function dwSave(){if(S.m)store.set('dw.'+S.m.id,DW.list)}
function showDwBar(){
  const d=DW.list.find(x=>x.id===DW.sel),bar=$('dwbar');bar.hidden=!d;if(!d)return;
  $('dwName').textContent=DW_NAME[d.type];
  const c=d.color||DW_COLORS[0];
  for(const b of $('dwColors').children)b.setAttribute('aria-pressed',String(b.dataset.c===c));
  $('dwColors').hidden=d.type==='long'||d.type==='short'||d.type==='fib'||d.type==='measure';
}
function dwDelete(){DW.list=DW.list.filter(d=>d.id!==DW.sel);DW.sel=null;dwSave();showDwBar();dw.update()}
function finishDraft(){
  const d=DW.draft;DW.draft=null;DW.start=null;
  if(!d){setTool('cursor');return}
  if(d.type!=='hline'&&d.type!=='long'&&d.type!=='short'){
    const A=dwXY(d.a),B=dwXY(d.b);if(!A||!B||Math.hypot(A.x-B.x,A.y-B.y)<5){setTool('cursor');return}
  }
  if(d.type==='long'||d.type==='short'){
    const A=dwXY(d.a),B=dwXY(d.b),a=S.an?S.an.atr:d.a.p*.003,dir=d.type==='long'?1:-1;
    if(!A||!B||Math.abs(A.y-B.y)<12||Math.abs(d.a.p-d.b.p)<.25*a)d.b={t:L2t(t2L(d.a.t)+30),p:d.a.p-dir*1.5*a};
    else if(Math.abs(A.x-B.x)<12)d.b.t=L2t(t2L(d.a.t)+30);
  }
  if(d.type==='long'||d.type==='short'){const dir=d.type==='long'?1:-1;if((d.a.p-d.b.p)*dir<0)d.b.p=d.a.p-(d.b.p-d.a.p)}
  DW.list.push(d);DW.sel=d.id;dwSave();setTool('cursor');showDwBar();dw.update();
}
function dwInit(){
  const el=$('chart');
  const pos=e=>{const r=el.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}};
  const inPlot=p=>{const w=chart.timeScale().width(),h=chart.panes()[0].getHeight();return p.x>=0&&p.x<=w&&p.y>=0&&p.y<=h};
  el.addEventListener('pointerdown',e=>{
    if(S.mode!=='chart'||!S.data.length)return;
    if(e.pointerType==='mouse'&&e.button!==0)return;
    const p=pos(e);if(!inPlot(p))return;
    if(DW.tool!=='cursor'){
      e.preventDefault();e.stopPropagation();
      const pt=toPoint(p);
      if(DW.draft){DW.draft.b=pt;finishDraft();return}
      if(DW.tool==='hline'){DW.draft={id:dwId(),type:'hline',a:pt};finishDraft();return}
      DW.draft={id:dwId(),type:DW.tool,a:pt,b:{t:pt.t,p:pt.p}};DW.start=p;DW.moved=false;dw.update();
      try{el.setPointerCapture(e.pointerId)}catch(_){}
      return;
    }
    const hit=dwHit(p.x,p.y);
    if(hit){
      e.preventDefault();e.stopPropagation();lockChart(true);
      DW.sel=hit.d.id;showDwBar();
      const ts=chart.timeScale();
      DW.drag={d:hit.d,h:hit.h,L0:ts.coordinateToLogical(p.x),P0:main.coordinateToPrice(p.y),
        a:{L:t2L(hit.d.a.t),p:hit.d.a.p},b:hit.d.b?{L:t2L(hit.d.b.t),p:hit.d.b.p}:null,moved:false};
      try{el.setPointerCapture(e.pointerId)}catch(_){}
      dw.update();
    }else if(DW.sel){DW.sel=null;showDwBar();dw.update()}
  },{capture:true});
  el.addEventListener('pointermove',e=>{
    if(S.mode!=='chart'||!S.data.length)return;
    const p=pos(e);
    if(DW.draft&&DW.draft.b){
      DW.draft.b=toPoint(p);
      if(DW.start&&Math.hypot(p.x-DW.start.x,p.y-DW.start.y)>8)DW.moved=true;
      dw.update();return;
    }
    if(DW.drag){
      const g=DW.drag,ts=chart.timeScale(),L=ts.coordinateToLogical(p.x),P=main.coordinateToPrice(p.y);if(L==null||P==null)return;
      g.moved=true;
      if(g.h)g.d[g.h]=toPoint(p);
      else{const dL=L-g.L0,dP=P-g.P0;g.d.a={t:L2t(g.a.L+dL),p:g.a.p+dP};if(g.b)g.d.b={t:L2t(g.b.L+dL),p:g.b.p+dP}}
      dw.update();return;
    }
    if(DW.tool==='cursor'&&e.pointerType==='mouse'){const h=inPlot(p)&&dwHit(p.x,p.y);el.style.cursor=h?(h.h?'grab':'pointer'):''}
  },{capture:true});
  const up=()=>{
    if(DW.draft&&DW.draft.b&&DW.moved){finishDraft();return}
    if(DW.drag){const moved=DW.drag.moved;DW.drag=null;lockChart(DW.tool!=='cursor');if(moved)dwSave();dw.update()}
  };
  el.addEventListener('pointerup',up,{capture:true});
  el.addEventListener('pointercancel',up,{capture:true});
  document.addEventListener('keydown',e=>{
    if(e.target.closest&&e.target.closest('input,textarea,select,dialog'))return;
    if((e.key==='Delete'||e.key==='Backspace')&&DW.sel){e.preventDefault();dwDelete()}
    else if(e.key==='Escape'){if(DW.draft||DW.tool!=='cursor')setTool('cursor');else if(DW.sel){DW.sel=null;showDwBar();dw.update()}}
  });
}
