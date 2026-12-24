/* Magnate FX service worker: the site and the app keep opening when the connection drops, and update themselves in the background.
   Prices (Hyperliquid, Binance, TradingView) always come from the network and are never stored. */
const V='11';
const NAME='mfx-'+V,q='?v='+V;
const SHELL=['./','./index.html','./trader/','./trader/index.html','./trader/manifest.webmanifest','./css/app.css'+q]
  .concat(['core','strategies','strategy-info','learn','worker','chart','strat-ui','trade','robots','agents','ui','app'].map(f=>'./js/'+f+'.js'+q),
  ['./vendor/lightweight-charts-5.3.0.js'+q,'./icons/favicon.svg','./icons/t-favicon.svg','./icons/t-icon-192.png','./icons/t-icon-512.png','./icons/t-apple-touch-icon.png']);
self.addEventListener('install',e=>e.waitUntil(caches.open(NAME).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==NAME).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const url=new URL(req.url),own=url.origin===self.location.origin,font=url.hostname==='fonts.googleapis.com'||url.hostname==='fonts.gstatic.com';
  if(!own&&!font)return;
  const put=r=>{if(r.ok||r.type==='opaque'){const c=r.clone();caches.open(NAME).then(x=>x.put(req,c))}return r};
  if(req.mode==='navigate'){e.respondWith(fetch(req).then(put).catch(()=>caches.match(req,{ignoreSearch:true}).then(h=>h||caches.match(url.pathname.includes('/trader')?'./trader/':'./'))));return}
  e.respondWith(caches.match(req).then(hit=>{const net=fetch(req).then(put).catch(()=>hit);return hit||net}));
});
