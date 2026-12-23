/* Magnate FX service worker: keeps the app shell available offline and updates it in the background.
   Market data (Hyperliquid, Binance, TradingView) always goes to the network and is never cached. */
const VERSION='mfx-3';
const SHELL=['./','./index.html','./css/app.css?v=3','./js/core.js?v=3','./js/chart.js?v=3','./js/trade.js?v=3','./js/agents.js?v=3','./js/ui.js?v=3','./js/app.js?v=3',
  './vendor/lightweight-charts-5.3.0.js?v=3','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png','./icons/favicon.svg','./icons/apple-touch-icon.png'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(VERSION).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const url=new URL(req.url);
  const own=url.origin===self.location.origin;
  const font=url.hostname==='fonts.googleapis.com'||url.hostname==='fonts.gstatic.com';
  if(!own&&!font)return;
  if(req.mode==='navigate'){
    e.respondWith(fetch(req).then(r=>{if(r.ok){const c=r.clone();caches.open(VERSION).then(x=>x.put('./index.html',c))}return r}).catch(()=>caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(hit=>{
    const net=fetch(req).then(r=>{if(r.ok||r.type==='opaque'){const c=r.clone();caches.open(VERSION).then(x=>x.put(req,c))}return r}).catch(()=>hit);
    return hit||net;
  }));
});
