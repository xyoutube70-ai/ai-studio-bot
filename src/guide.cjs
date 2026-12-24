/* builds strategiyalar/index.html: a plain, readable guide to every strategy (also what search engines read) */
const fs=require('fs'),vm=require('vm'),path=require('path'),root=path.join(__dirname,'..'),[ver,URL_,OG]=process.argv.slice(2);
const ctx={console,document:undefined,localStorage:undefined};vm.createContext(ctx);
vm.runInContext(['core','strategies','strategy-info'].map(f=>fs.readFileSync(root+'/js/'+f+'.js','utf8')).join('\n;\n')+'\n;globalThis.X={SINFO,SCATS,thumb,TFS,esc}',ctx);
const {SINFO,SCATS,thumb,TFS,esc}=ctx.X,tf=t=>TFS.find(x=>x.id===t).label,cats=SCATS.filter(c=>c[0]!=='ai');
const card=x=>`<article id="${x.id}"><div class="pic">${thumb(x.pic)}</div><div><h3>${esc(x.name)}</h3><p class="by">${esc(x.by)} · ${x.tfs.map(tf).join(', ')}</p><p>${esc(x.d)}</p><dl><dt>Kirish</dt><dd>${esc(x.en)}</dd><dt>Stop</dt><dd>${esc(x.sl)}</dd><dt>Maqsad</dt><dd>${esc(x.tp)}</dd></dl><a href="../index.html?s=${x.id}#XAUUSD-${x.tfs[Math.min(1,x.tfs.length-1)]}">Oltin grafigida ochish</a></div></article>`;
const ld={'@context':'https://schema.org','@type':'ItemList',name:'Treding strategiyalari',numberOfItems:SINFO.length,itemListElement:SINFO.map((x,i)=>({'@type':'ListItem',position:i+1,name:x.name,url:URL_+'strategiyalar/#'+x.id}))};
fs.mkdirSync(root+'/strategiyalar',{recursive:true});
fs.writeFileSync(root+'/strategiyalar/index.html',`<!DOCTYPE html>
<html lang="uz">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Treding strategiyalari oʻzbek tilida: ${SINFO.length} ta mashhur strategiya — Magnate FX</title>
<meta name="description" content="Order Block, FVG, ICT Silver Bullet, Supertrend, Turtle Trading, Wyckoff, Elliott, Fibonachchi va boshqa mashhur treding strategiyalari: nima, qachon kiriladi, stop va maqsad qayerda. Magnate FX qoʻllanmasi.">
<link rel="canonical" href="${URL_}strategiyalar/">
<meta property="og:title" content="${SINFO.length} ta mashhur treding strategiyasi oʻzbek tilida — Magnate FX"><meta property="og:image" content="${OG}"><meta property="og:type" content="article">
<meta name="theme-color" content="#0b0d11"><link rel="icon" href="../icons/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="../icons/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<style>
:root{--bg:#0b0d11;--p1:#13161c;--p2:#191d25;--ln:#262d39;--ink:#e9ebf0;--ink2:#c4c9d3;--mute:#9099ab;--gold:#e2b55c;color-scheme:dark}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:72px}@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.6 Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased}::selection{background:rgba(226,181,92,.32)}
a{color:var(--gold)}:focus-visible{outline:2px solid var(--gold);outline-offset:3px;border-radius:4px}
header{position:sticky;top:0;z-index:2;background:rgba(11,13,17,.94);border-bottom:1px solid var(--ln);padding:12px max(20px,calc(50vw - 520px));display:flex;gap:18px;align-items:center;justify-content:space-between}
header a{color:var(--ink);text-decoration:none;font-weight:800;font-size:18px;display:flex;gap:10px;align-items:center}header a i{font-style:normal;color:var(--gold)}header img{width:30px;height:30px}
header a.go{background:var(--gold);color:#18140b;font-size:14px;font-weight:700;padding:9px 16px;border-radius:9px}
main{max-width:1040px;margin:0 auto;padding:44px 20px 80px}
h1{font-size:clamp(1.8rem,5vw,2.7rem);line-height:1.15;letter-spacing:-.02em;margin:0 0 14px;text-wrap:balance;max-width:20ch}
.lead{color:var(--ink2);max-width:66ch;margin:0 0 26px}
nav{display:flex;flex-wrap:wrap;gap:8px 20px;margin-bottom:12px}nav a{color:var(--ink2);text-underline-offset:4px}nav a:hover{color:var(--gold)}
h2{font-size:1.45rem;margin:56px 0 8px;letter-spacing:-.01em}
article{display:grid;grid-template-columns:200px minmax(0,1fr);gap:26px;padding:26px 0;border-top:1px solid var(--ln)}
.pic svg{width:100%;height:auto;background:var(--p1);border-radius:10px;padding:8px;display:block}
h3{margin:0;font-size:1.12rem}p{margin:8px 0;color:var(--ink2);max-width:68ch}.by{margin:2px 0 8px;color:var(--mute);font-size:14px}
dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 16px;margin:10px 0 14px;font-size:15px}dt{color:var(--mute)}dd{margin:0;color:var(--ink2)}
footer{margin-top:60px;padding-top:20px;border-top:1px solid var(--ln);color:var(--mute);font-size:14px}
@media (max-width:640px){article{grid-template-columns:minmax(0,1fr);gap:14px}.pic svg{max-width:220px}main{padding-top:30px}}
</style>
</head>
<body>
<header><a href="../index.html"><img src="../icons/favicon.svg" alt="" width="30" height="30"><span>Magnate <i>FX</i></span></a><a class="go" href="../index.html">Grafikni ochish</a></header>
<main>
<h1>Mashhur treding strategiyalari oʻzbek tilida</h1>
<p class="lead">Dunyodagi treyderlar eng koʻp ishlatadigan ${SINFO.length} ta strategiya: nima ekani, qachon kirilishi, stop va maqsad qayerga qoʻyilishi. Har birini Magnate FX grafigida bir bosishda koʻrish mumkin.</p>
<nav aria-label="Turkumlar">${cats.map(([k,l])=>`<a href="#t-${k}">${l}</a>`).join('')}</nav>
${cats.map(([k,l])=>`<h2 id="t-${k}">${l}</h2>\n`+SINFO.filter(x=>x.cat===k).map(card).join('\n')).join('\n')}
<footer>Magnate FX. Bu oʻquv maʼlumoti, moliyaviy maslahat emas. Strategiyaning oʻtmishdagi natijasi kelajakni kafolatlamaydi. <a href="../trader/index.html">Magnate Trader ilovasi</a></footer>
</main>
</body>
</html>
`);
console.log('guide',SINFO.length);
